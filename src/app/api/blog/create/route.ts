// src/app/api/blog/create/route.ts
import { NextRequest, NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import { createServerClient } from '@/lib/supabase/server';
import { requireAdmin } from '@/lib/auth/admin';
import { NO_STORE_HEADERS, errorMessage, isValidSlug, slugify } from '@/lib/api-helpers';

const STATUSES = new Set(['draft', 'published', 'archived']);

export async function POST(request: NextRequest) {
  const unauthorized = requireAdmin(request);
  if (unauthorized) return unauthorized;

  try {
    const body = await request.json();

    if (!body.title || !body.content) {
      return NextResponse.json(
        { success: false, error: 'Title and content are required.' },
        { status: 400 },
      );
    }

    const status = body.status === undefined ? 'draft' : String(body.status);
    if (!STATUSES.has(status)) {
      return NextResponse.json(
        { success: false, error: 'status must be draft, published or archived.' },
        { status: 400 },
      );
    }

    // Slugs are ASCII-only (the views/likes/comments APIs reject anything else).
    // A Hindi title slugifies to '' — send an explicit `slug`, or one is generated.
    let slug = typeof body.slug === 'string' && body.slug.trim() ? slugify(body.slug) : slugify(String(body.title));
    if (!slug) slug = `post-${Date.now().toString(36)}`;
    if (!isValidSlug(slug)) {
      return NextResponse.json({ success: false, error: 'Invalid slug.' }, { status: 400 });
    }

    const content = String(body.content);
    const wordCount = content.trim() ? content.trim().split(/\s+/).length : 0;
    const readTime = Math.max(1, Math.ceil(wordCount / 200));

    const supabase = await createServerClient();
    const row = {
      title: String(body.title),
      excerpt: body.excerpt || null,
      content,
      cover_image: body.coverImage || null,
      category_id: body.categoryId || body.category || null,
      author_id: body.authorId || null,
      tags: Array.isArray(body.tags) ? body.tags : [],
      featured: Boolean(body.featured),
      read_time: readTime,
      status,
      published_at: status === 'published' ? new Date().toISOString() : null,
      meta_title: body.metaTitle || body.title,
      meta_description: body.metaDescription || body.excerpt || null,
    };

    let result = await supabase.from('blog_posts').insert([{ slug, ...row }]).select().single();

    // Slug already taken: retry once with a short random suffix instead of failing.
    if (result.error?.code === '23505') {
      slug = `${slug.slice(0, 110)}-${Math.random().toString(36).slice(2, 6)}`;
      result = await supabase.from('blog_posts').insert([{ slug, ...row }]).select().single();
    }
    if (result.error) throw result.error;

    revalidatePath('/blog');
    revalidatePath(`/blog/${slug}`);

    return NextResponse.json({ success: true, data: result.data }, { headers: NO_STORE_HEADERS });
  } catch (error) {
    return NextResponse.json(
      { success: false, error: errorMessage(error) },
      { status: 500, headers: NO_STORE_HEADERS },
    );
  }
}
