// src/app/api/blog/delete/[id]/route.ts
import { NextRequest, NextResponse } from 'next/server';
import { createServerClient } from '@/lib/supabase/server';
import { requireAdmin } from '@/lib/auth/admin';

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const unauthorized = requireAdmin(request);
  if (unauthorized) return unauthorized;

  try {
    const { id } = await params;
    if (!id) {
      return NextResponse.json(
        { success: false, error: 'Post id is required.' },
        { status: 400 },
      );
    }

    const supabase = await createServerClient();
    const { error } = await supabase.from('blog_posts').delete().eq('id', id);
    if (error) throw error;

    return NextResponse.json(
      { success: true },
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
