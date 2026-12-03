// src/app/api/blog/update/[id]/route.ts
import { NextRequest, NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import { createServerClient } from '@/lib/supabase/server';
import { requireAdmin } from '@/lib/auth/admin';
import { NO_STORE_HEADERS, errorMessage } from '@/lib/api-helpers';

const STATUSES = new Set(['draft', 'published', 'archived']);

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const unauthorized = requireAdmin(request);
  if (unauthorized) return unauthorized;

  try {
    const { id } = await params;
    const body = await request.json();

    if (!id) {
      return NextResponse.json({ success: false, error: 'Post id is required.' }, { status: 400 });
    }
    if (body.title !== undefined && !String(body.title).trim()) {
      return NextResponse.json({ success: false, error: 'Title cannot be empty.' }, { status: 400 });
    }
    if (body.content !== undefined && !String(body.content).trim()) {
      return NextResponse.json({ success: false, error: 'Content cannot be empty.' }, { status: 400 });
    }
    if (body.status !== undefined && !STATUSES.has(String(body.status))) {
      return NextResponse.json(
        { success: false, error: 'status must be draft, published or archived.' },
        { status: 400 },
      );
    }

    const supabase = await createServerClient();

    const { data: existing, error: lookupError } = await supabase
      .from('blog_posts')
      .select('id, slug, status, published_at')
      .eq('id', id)
      .maybeSingle();
    if (lookupError) throw lookupError;
    if (!existing) {
      return NextResponse.json({ success: false, error: 'Post not found.' }, { status: 404 });
    }

    // Partial update: only fields that were actually sent are written, so saving
    // from a form that omits e.g. author or tags no longer wipes them.
    const patch: Record<string, unknown> = { updated_at: new Date().toISOString() };

    if (body.title !== undefined) {
      patch.title = String(body.title);
      if (body.metaTitle === undefined) patch.meta_title = String(body.title);
    }
    if (body.content !== undefined) {
      const content = String(body.content);
      patch.content = content;
      patch.read_time = Math.max(1, Math.ceil(content.trim().split(/\s+/).length / 200));
    }
    if (body.excerpt !== undefined) patch.excerpt = body.excerpt || null;
    if (body.coverImage !== undefined) patch.cover_image = body.coverImage || null;
    if (body.categoryId !== undefined || body.category !== undefined) {
      patch.category_id = body.categoryId || body.category || null;
    }
    if (body.authorId !== undefined) patch.author_id = body.authorId || null;
    if (body.tags !== undefined) patch.tags = Array.isArray(body.tags) ? body.tags : [];
    if (body.featured !== undefined) patch.featured = Boolean(body.featured);
    if (body.metaTitle !== undefined) patch.meta_title = body.metaTitle || body.title || null;
    if (body.metaDescription !== undefined) patch.meta_description = body.metaDescription || null;

    if (body.status !== undefined) {
      patch.status = String(body.status);
      // First time it goes live, stamp published_at (create-as-draft then publish used to stay null).
      if (patch.status === 'published' && !existing.published_at) {
        patch.published_at = new Date().toISOString();
      }
    }

    const { data, error } = await supabase
      .from('blog_posts')
      .update(patch)
      .eq('id', id)
      .select()
      .single();
    if (error) throw error;

    revalidatePath('/blog');
    revalidatePath(`/blog/${existing.slug}`);

    return NextResponse.json({ success: true, data }, { headers: NO_STORE_HEADERS });
  } catch (error) {
    return NextResponse.json(
      { success: false, error: errorMessage(error) },
      { status: 500, headers: NO_STORE_HEADERS },
    );
  }
}
