// src/app/api/revalidate/route.ts
// Manual escape hatch: blog create/update/delete now revalidate themselves, so this is only
// needed when you edit blog data directly in Supabase. Admin-only.
import { NextRequest, NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import { requireAdmin } from '@/lib/auth/admin';

function isAllowedBlogPath(path: unknown): path is string {
  return (
    typeof path === 'string' &&
    path.startsWith('/blog') &&
    !path.includes('..') &&
    !path.includes('://')
  );
}

export async function POST(request: NextRequest) {
  const authError = requireAdmin(request);
  if (authError) return authError;

  try {
    const body = await request.json().catch(() => ({}));
    const path = body?.path;

    // The CMS always needs the blog index refreshed after a write.
    revalidatePath('/blog');

    // Only allow blog paths. Do not expose arbitrary cache invalidation.
    if (path !== undefined && !isAllowedBlogPath(path)) {
      return NextResponse.json(
        { revalidated: false, error: 'Only /blog paths may be revalidated.' },
        { status: 400 },
      );
    }

    if (path && path !== '/blog') {
      revalidatePath(path);
    }

    return NextResponse.json({ revalidated: true, now: Date.now() });
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    return NextResponse.json(
      { revalidated: false, error: errorMessage },
      { status: 500 },
    );
  }
}
