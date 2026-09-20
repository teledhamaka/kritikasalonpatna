import { NextRequest, NextResponse } from 'next/server';
import { createServerClient } from '@/lib/supabase/server';
import { getEngagementState, toggleEngagement, applyVisitorCookie } from '@/lib/engagement-server';

export async function GET(_request: NextRequest, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  try {
    const supabase = await createServerClient();
    const { data: post } = await supabase.from('blog_posts').select('id').eq('slug', slug).single();
    if (!post) return NextResponse.json({ error: 'Post not found' }, { status: 404 });
    const state = await getEngagementState('blog', slug);
    return NextResponse.json({ likes: state.counts.like, isLiked: state.liked });
  } catch (error) {
    console.error('Blog like GET failed', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function POST(request: NextRequest, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  try {
    const supabase = await createServerClient();
    const { data: post } = await supabase.from('blog_posts').select('id').eq('slug', slug).single();
    if (!post) return NextResponse.json({ error: 'Post not found' }, { status: 404 });
    const body = await request.json().catch(() => ({}));
    const enabled = typeof body?.enabled === 'boolean' ? body.enabled : true;
    const result = await toggleEngagement('blog', slug, 'like', enabled);
    const response = NextResponse.json({ success: true, likes: result.state.counts.like, isLiked: result.state.liked });
    return applyVisitorCookie(response, result.visitorId, result.shouldSetCookie);
  } catch (error) {
    console.error('Blog like POST failed', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
