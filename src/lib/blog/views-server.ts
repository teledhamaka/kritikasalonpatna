// src/lib/blog/views-server.ts
import 'server-only';
import { createServerClient } from '@/lib/supabase/server';

/**
 * Reads persistent view counts for a set of slugs.
 * Returns a map keyed by slug; missing slugs default to 0.
 * Never throws — failures fall back to empty (0 views).
 *
 * Reads `post_analytics` - the table /api/views/[slug] writes (increment_post_views RPC)
 * and /api/analytics/[slug] reads. It used to read a different table (`post_views`),
 * so server-rendered pages showed 0 views while the API counted real ones.
 */
export async function getViewCounts(
  slugs: string[]
): Promise<Record<string, number>> {
  if (!slugs.length) return {};

  try {
    const supabase = await createServerClient();
    const { data, error } = await supabase
      .from('post_analytics')
      .select('slug, views')
      .in('slug', slugs);

    if (error || !data) return {};

    const out: Record<string, number> = {};
    for (const row of data) {
      if (row && typeof row.slug === 'string') {
        out[row.slug] =
          typeof row.views === 'number' && row.views >= 0 ? row.views : 0;
      }
    }
    return out;
  } catch {
    return {};
  }
}

export async function getViewCount(slug: string): Promise<number> {
  const map = await getViewCounts([slug]);
  return map[slug] ?? 0;
}