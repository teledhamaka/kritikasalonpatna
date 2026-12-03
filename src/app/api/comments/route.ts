// src/app/api/comments/route.ts
import { NextRequest, NextResponse } from 'next/server';
import { createServerClient } from '@/lib/supabase/server';
import { isPublishedPost } from '@/lib/blog-source';
import { isValidEmail, isValidSlug, rateLimit } from '@/lib/api-helpers';

export async function POST(request: NextRequest) {
  const limited = rateLimit(request, 'comments', 5, 60_000);
  if (!limited.allowed) return limited.response;

  try {
    const body = await request.json().catch(() => null);
    const slug = body?.slug;
    const name = typeof body?.name === 'string' ? body.name.trim() : '';
    const comment = typeof body?.comment === 'string' ? body.comment.trim() : '';
    const email = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : '';
    const parentId = typeof body?.parent_id === 'string' && body.parent_id ? body.parent_id : null;

    if (!isValidSlug(slug) || !name || !comment) {
      return NextResponse.json({ error: 'Slug, name, and comment are required' }, { status: 400 });
    }
    if (name.length < 2 || name.length > 100) {
      return NextResponse.json({ error: 'Name must be between 2 and 100 characters' }, { status: 400 });
    }
    if (comment.length < 10 || comment.length > 1000) {
      return NextResponse.json({ error: 'Comment must be between 10 and 1000 characters' }, { status: 400 });
    }
    if (email && !isValidEmail(email)) {
      return NextResponse.json({ error: 'Invalid email address' }, { status: 400 });
    }

    // Comments only on posts that exist and are live (file-based or database).
    if (!(await isPublishedPost(slug))) return NextResponse.json({ error: 'Post not found' }, { status: 404 });

    const supabase = await createServerClient();

    // A reply must point at a comment on the same post.
    if (parentId) {
      const { data: parent } = await supabase
        .from('comments')
        .select('id')
        .eq('id', parentId)
        .eq('slug', slug)
        .maybeSingle();
      if (!parent) return NextResponse.json({ error: 'Parent comment not found' }, { status: 400 });
    }

    const { data, error } = await supabase
      .from('comments')
      .insert([{ slug, name, email: email || null, comment, parent_id: parentId }])
      .select()
      .single();

    if (error) {
      console.error('Supabase error:', error);
      return NextResponse.json({ error: 'Failed to create comment' }, { status: 500 });
    }

    // Never echo the commenter's e-mail back.
    const { email: _email, ...publicComment } = data as Record<string, unknown>;
    return NextResponse.json({ success: true, comment: publicComment }, { status: 201 });
  } catch (error) {
    console.error('Error creating comment:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
