// src/app/api/engagement/summary/route.ts
// Roll-up used by the home page and category pages:
//   service likes/saves/shares -> category -> whole site.
import { NextResponse } from 'next/server';
import {
  ENGAGEMENT_CATEGORIES,
  EngagementCategory,
  getEngagementAdminClient,
  serviceIdsForCategory,
} from '@/lib/engagement-content';

type Admin = NonNullable<ReturnType<typeof getEngagementAdminClient>>;
type Counts = { like: number; save: number };

const PAGE = 1000;
const IN_CHUNK = 100; // keeps the .in(...) URL well under proxy length limits

/** Reads the whole counts view (PostgREST caps a single response at ~1000 rows). */
async function fetchAllCounts(supabase: Admin) {
  const rows: { content_type: string; content_id: string; action: string; count: number }[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await supabase
      .from('content_engagement_counts')
      .select('content_type,content_id,action,count')
      .in('content_type', ['service', 'category'])
      .order('content_type')
      .order('content_id')
      .order('action')
      .range(from, from + PAGE - 1);
    if (error) throw error;
    rows.push(...(data || []));
    if (!data || data.length < PAGE) break;
  }
  return rows;
}

async function countShares(supabase: Admin, type: 'service' | 'category', ids: string[]) {
  if (ids.length === 0) return 0;
  const chunks: string[][] = [];
  for (let i = 0; i < ids.length; i += IN_CHUNK) chunks.push(ids.slice(i, i + IN_CHUNK));

  const counts = await Promise.all(
    chunks.map(async (chunk) => {
      const { count, error } = await supabase
        .from('content_share_events')
        .select('id', { count: 'exact', head: true })
        .eq('content_type', type)
        .in('content_id', chunk);
      if (error) throw error;
      return count || 0;
    }),
  );
  return counts.reduce((a, b) => a + b, 0);
}

async function computeSummary() {
  try {
    const supabase = getEngagementAdminClient();
    if (!supabase) return NextResponse.json({ error: 'Engagement tracking is not configured' }, { status: 503 });

    const engagementRows = await fetchAllCounts(supabase);

    // BUG FIX: the old loop never stored `item` back into the map, so every like/save
    // count in this summary was 0. It is now written back with direct.set(...).
    const direct = new Map<string, Counts>();
    for (const row of engagementRows) {
      const key = `${row.content_type}:${row.content_id}`;
      const item = direct.get(key) || { like: 0, save: 0 };
      if (row.action === 'like' || row.action === 'save') item[row.action] = Number(row.count) || 0;
      direct.set(key, item);
    }

    const perCategory = await Promise.all(
      ENGAGEMENT_CATEGORIES.map(async (category: EngagementCategory) => {
        const ids = serviceIdsForCategory(category);
        const own = direct.get(`category:${category}`);

        let serviceLikes = 0;
        let serviceSaves = 0;
        for (const id of ids) {
          const item = direct.get(`service:${id}`);
          serviceLikes += item?.like || 0;
          serviceSaves += item?.save || 0;
        }

        const [serviceShares, categoryShares] = await Promise.all([
          countShares(supabase, 'service', ids),
          countShares(supabase, 'category', [category]),
        ]);

        const likes = own?.like || 0;
        const saves = own?.save || 0;
        const shares = serviceShares + categoryShares;

        return [
          category,
          {
            // Existing fields (unchanged meaning, so current UI keeps working):
            likes,               // likes on the category itself
            saves,
            shares,              // service + category shares combined
            serviceLikes,        // sum of its services' likes
            serviceSaves,
            serviceShares,
            // New, unambiguous roll-ups (category + its services):
            totalLikes: likes + serviceLikes,
            totalSaves: saves + serviceSaves,
            totalShares: shares,
          },
        ] as const;
      }),
    );

    const categories = Object.fromEntries(perCategory);
    const totals = perCategory.reduce(
      (acc, [, v]) => ({
        likes: acc.likes + v.totalLikes,
        saves: acc.saves + v.totalSaves,
        shares: acc.shares + v.totalShares,
      }),
      { likes: 0, saves: 0, shares: 0 },
    );

    return NextResponse.json(
      { categories, totals },
      { headers: { 'Cache-Control': 'public, s-maxage=30, stale-while-revalidate=120' } },
    );
  } catch (error) {
    console.error('Engagement summary failed', error);
    return NextResponse.json({ error: 'Unable to load engagement summary' }, { status: 500 });
  }
}

// Every page load asks for this roll-up (home + each category), and it takes ~12 queries.
// Keep the last good answer for 60 s per server instance, and serve it (marked stale) if
// Supabase is briefly unreachable, instead of failing every visitor.
let cache: { at: number; body: unknown } | null = null;
const TTL_MS = 60_000;
const HEADERS = { 'Cache-Control': 'public, s-maxage=30, stale-while-revalidate=120' };

export async function GET() {
  if (cache && Date.now() - cache.at < TTL_MS) {
    return NextResponse.json(cache.body, { headers: HEADERS });
  }
  const response = await computeSummary();
  if (response.ok) {
    cache = { at: Date.now(), body: await response.clone().json() };
    return response;
  }
  if (cache) return NextResponse.json(cache.body, { headers: { ...HEADERS, 'X-Engagement-Stale': '1' } });
  return NextResponse.json({ error: 'Engagement summary unavailable' }, { status: 503 });
}
