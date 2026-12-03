// src/app/api/comments/[slug]/route.ts
import { NextRequest, NextResponse } from 'next/server';
import { createServerClient } from '@/lib/supabase/server';
import { isValidSlug } from '@/lib/api-helpers';

interface PublicComment {
  id: string;
  slug: string;
  parent_id: string | null;
  created_at: string;
  [key: string]: unknown;
}
interface CommentWithReplies extends PublicComment {
  replies: CommentWithReplies[];
}

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ slug: string }> },
) {
  try {
    const { slug } = await params;
    if (!isValidSlug(slug)) {
      return NextResponse.json({ error: 'Post slug is required' }, { status: 400 });
    }

    const supabase = await createServerClient();
    const { data, error } = await supabase
      .from('comments')
      .select('*')
      .eq('slug', slug)
      .order('created_at', { ascending: false });

    if (error) {
      console.error('Supabase error:', error);
      return NextResponse.json({ error: 'Failed to fetch comments' }, { status: 500 });
    }

    // PRIVACY: this endpoint is public. Strip commenter e-mail / IP-style columns
    // (select('*') used to return every commenter's e-mail to anyone).
    const comments: PublicComment[] = (data ?? []).map((row: Record<string, unknown>) => {
      const { email: _e, user_ip: _ip, user_agent: _ua, ...safe } = row;
      return safe as PublicComment;
    });

    const byId = new Map<string, CommentWithReplies>();
    comments.forEach((c) => byId.set(c.id, { ...c, replies: [] }));

    const roots: CommentWithReplies[] = [];
    comments.forEach((c) => {
      const node = byId.get(c.id)!;
      const parent = c.parent_id ? byId.get(c.parent_id) : undefined;
      if (parent) parent.replies.push(node);
      else if (!c.parent_id) roots.push(node);
    });
    // Newest thread first, but replies read top-to-bottom in time order.
    byId.forEach((node) => node.replies.reverse());

    return NextResponse.json({
      comments: roots,
      total: comments.length, // every comment incl. replies (was: top-level only)
      rootTotal: roots.length,
    });
  } catch (error) {
    console.error('Error fetching comments:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
