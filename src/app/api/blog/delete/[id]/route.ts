// src/app/api/blog/delete/[id]/route.ts
import { NextRequest, NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import { createServerClient } from '@/lib/supabase/server';
import { requireAdmin } from '@/lib/auth/admin';
import { NO_STORE_HEADERS, errorMessage } from '@/lib/api-helpers';

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const unauthorized = requireAdmin(request);
  if (unauthorized) return unauthorized;

  try {
    const { id } = await params;
    if (!id) {
      return NextResponse.json({ success: false, error: 'Post id is required.' }, { status: 400 });
    }

    const supabase = await createServerClient();

    const { data: post } = await supabase.from('blog_posts').select('slug').eq('id', id).maybeSingle();

    const { error } = await supabase.from('blog_posts').delete().eq('id', id);
    if (error) throw error;

    if (post?.slug) {
      // Best-effort cleanup so a future post re-using this slug doesn't inherit
      // the old comments and view count. (Likes/saves/shares live in the engagement
      // tables — clean those with a SQL job if you want them gone too.)
      const cleanups = await Promise.allSettled([
        supabase.from('comments').delete().eq('slug', post.slug),
        supabase.from('post_analytics').delete().eq('slug', post.slug),
      ]);
      cleanups.forEach((result) => {
        if (result.status === 'rejected') console.warn('Blog delete cleanup failed:', result.reason);
      });
      revalidatePath(`/blog/${post.slug}`);
    }
    revalidatePath('/blog');

    return NextResponse.json({ success: true }, { headers: NO_STORE_HEADERS });
  } catch (error) {
    return NextResponse.json(
      { success: false, error: errorMessage(error) },
      { status: 500, headers: NO_STORE_HEADERS },
    );
  }
}
