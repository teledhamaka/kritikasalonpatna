import { NextRequest, NextResponse } from 'next/server';
import { createServerClient } from '@/lib/supabase/server';
import { getEngagementState, toggleEngagement, applyVisitorCookie } from '@/lib/engagement-server';

export async function GET(_request: NextRequest, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  try {
    const supabase = await createServerClient();
    const { data: post } = await supabase.from('blog_posts').select('id,title').eq('slug', slug).single();
    if (!post) return NextResponse.json({ error: 'Post not found' }, { status: 404 });
    const state = await getEngagementState('blog', slug);
    return NextResponse.json({ isBookmarked: state.saved, saves: state.counts.save, postId: post.id, title: post.title });
  } catch (error) {
    console.error('Bookmark GET failed', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

async function mutate(request: NextRequest, slug: string, enabled: boolean) {
  const supabase = await createServerClient();
  const { data: post } = await supabase.from('blog_posts').select('id').eq('slug', slug).single();
  if (!post) return NextResponse.json({ error: 'Post not found' }, { status: 404 });
  const result = await toggleEngagement('blog', slug, 'save', enabled);
  const response = NextResponse.json({ success: true, isBookmarked: result.state.saved, saves: result.state.counts.save });
  return applyVisitorCookie(response, result.visitorId, result.shouldSetCookie);
}

export async function POST(request: NextRequest, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const body = await request.json().catch(() => ({}));
  return mutate(request, slug, typeof body?.enabled === 'boolean' ? body.enabled : true);
}

export async function DELETE(request: NextRequest, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  return mutate(request, slug, false);
}
