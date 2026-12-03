// src/app/api/blog/[slug]/like/route.ts
// Thin blog-specific wrapper over the generic engagement store (POST /api/engagement).
import { NextRequest, NextResponse } from 'next/server';
import { isPublishedPost } from '@/lib/blog-source';
import { getEngagementState, toggleEngagement, applyVisitorCookie } from '@/lib/engagement-server';
import { isValidSlug, rateLimit } from '@/lib/api-helpers';

const publishedPostExists = (slug: string) => isPublishedPost(slug);

export async function GET(_request: NextRequest, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  try {
    if (!(await publishedPostExists(slug))) return NextResponse.json({ error: 'Post not found' }, { status: 404 });
    const state = await getEngagementState('blog', slug);
    return NextResponse.json({ likes: state.counts.like, isLiked: state.liked });
  } catch (error) {
    console.error('Blog like GET failed', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function POST(request: NextRequest, { params }: { params: Promise<{ slug: string }> }) {
  const limited = rateLimit(request, 'blog-like', 60, 60_000);
  if (!limited.allowed) return limited.response;

  const { slug } = await params;
  try {
    if (!(await publishedPostExists(slug))) return NextResponse.json({ error: 'Post not found' }, { status: 404 });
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
