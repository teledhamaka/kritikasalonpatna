// src/app/api/blog/update/[id]/route.ts
import { NextRequest, NextResponse } from 'next/server';
import { createServerClient } from '@/lib/supabase/server';
import { requireAdmin } from '@/lib/auth/admin';

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const unauthorized = requireAdmin(request);
  if (unauthorized) return unauthorized;

  try {
    const { id } = await params;
    const body = await request.json();

    if (!id || !body.title || !body.content) {
      return NextResponse.json(
        { success: false, error: 'Post id, title and content are required.' },
        { status: 400 },
      );
    }

    const supabase = await createServerClient();
    const content = String(body.content);
    const wordCount = content.trim() ? content.trim().split(/\s+/).length : 0;
    const readTime = Math.max(1, Math.ceil(wordCount / 200));

    const { data, error } = await supabase
      .from('blog_posts')
      .update({
        title: String(body.title),
        excerpt: body.excerpt || null,
        content,
        cover_image: body.coverImage || null,
        category_id: body.categoryId || body.category || null,
        author_id: body.authorId || null,
        tags: Array.isArray(body.tags) ? body.tags : [],
        featured: Boolean(body.featured),
        read_time: readTime,
        status: body.status || 'draft',
        meta_title: body.metaTitle || body.title,
        meta_description: body.metaDescription || body.excerpt || null,
        updated_at: new Date().toISOString(),
      })
      .eq('id', id)
      .select()
      .single();

    if (error) throw error;

    return NextResponse.json(
      { success: true, data },
      { headers: { 'Cache-Control': 'no-store' } },
    );
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    return NextResponse.json(
      { success: false, error: errorMessage },
      { status: 500, headers: { 'Cache-Control': 'no-store' } },
    );
  }
}
