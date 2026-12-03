// src/app/api/bookmarks/[slug]/route.ts
// Thin blog-specific wrapper over the generic engagement store (action 'save').
import { NextRequest, NextResponse } from 'next/server';
import { isPublishedPost, listPublishedPosts } from '@/lib/blog-source';
import { getEngagementState, toggleEngagement, applyVisitorCookie } from '@/lib/engagement-server';
import { isValidSlug, rateLimit } from '@/lib/api-helpers';

async function findPublishedPost(slug: string) {
  if (!isValidSlug(slug) || !(await isPublishedPost(slug))) return null;
  const post = (await listPublishedPosts()).find(candidate => candidate.slug === slug);
  return { id: slug, title: post?.title ?? slug };
}

export async function GET(_request: NextRequest, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  try {
    const post = await findPublishedPost(slug);
    if (!post) return NextResponse.json({ error: 'Post not found' }, { status: 404 });
    const state = await getEngagementState('blog', slug);
    return NextResponse.json({ isBookmarked: state.saved, saves: state.counts.save, postId: post.id, title: post.title });
  } catch (error) {
    console.error('Bookmark GET failed', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

async function mutate(request: NextRequest, slug: string, enabled: boolean) {
  const limited = rateLimit(request, 'blog-bookmark', 60, 60_000);
  if (!limited.allowed) return limited.response;

  try {
    const post = await findPublishedPost(slug);
    if (!post) return NextResponse.json({ error: 'Post not found' }, { status: 404 });
    const result = await toggleEngagement('blog', slug, 'save', enabled);
    const response = NextResponse.json({ success: true, isBookmarked: result.state.saved, saves: result.state.counts.save });
    return applyVisitorCookie(response, result.visitorId, result.shouldSetCookie);
  } catch (error) {
    console.error('Bookmark update failed', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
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
