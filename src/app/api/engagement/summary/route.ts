import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import makeupServices from '../../../../../public/makeup_services.json';
import hairServices from '../../../../../public/hair_services.json';
import nailServices from '../../../../../public/nail_services.json';
import skinServices from '../../../../../public/skin_services.json';
import comboServices from '../../../../../public/combo_services.json';

const CATEGORIES = ['makeup', 'hair', 'nails', 'skin', 'combo', 'bridal'] as const;
type Category = typeof CATEGORIES[number];

function db() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return null;
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}

function idsForCategory(category: Category): string[] {
  if (category === 'makeup') return makeupServices.map((s: any) => String(s.id));
  if (category === 'hair') return hairServices.map((s: any) => String(s.id));
  if (category === 'nails') return nailServices.map((s: any) => String(s.id));
  if (category === 'skin') return skinServices.map((s: any) => String(s.id));
  if (category === 'combo') return comboServices.map((s: any) => String(s.id));
  return [];
}

async function countShares(supabase: ReturnType<typeof db>, ids: string[]) {
  if (!supabase || ids.length === 0) return 0;
  let total = 0;
  for (let i = 0; i < ids.length; i += 500) {
    const chunk = ids.slice(i, i + 500);
    const { count, error } = await supabase
      .from('content_share_events')
      .select('id', { count: 'exact', head: true })
      .eq('content_type', 'service')
      .in('content_id', chunk);
    if (error) throw error;
    total += count || 0;
  }
  return total;
}

export async function GET(_request: NextRequest) {
  try {
    const supabase = db();
    if (!supabase) return NextResponse.json({ error: 'Engagement tracking is not configured' }, { status: 503 });

    const { data: engagementRows, error } = await supabase
      .from('content_engagement_counts')
      .select('content_type,content_id,action,count')
      .in('content_type', ['service', 'category']);
    if (error) throw error;

    const direct = new Map<string, { like: number; save: number }>();
    for (const row of engagementRows || []) {
      const key = `${row.content_type}:${row.content_id}`;
      const item = direct.get(key) || { like: 0, save: 0 };
      const action = row.action as string;
  if (action === 'like' || action === 'save') {
    item[action] = Number(row.count) || 0;
  }
    }

    const categories = Object.fromEntries(CATEGORIES.map((category) => [category, {
      likes: direct.get(`category:${category}`)?.like || 0,
      saves: direct.get(`category:${category}`)?.save || 0,
      shares: 0,
      serviceLikes: 0,
      serviceSaves: 0,
      serviceShares: 0,
    }]));

    for (const category of CATEGORIES) {
      const ids = idsForCategory(category);
      for (const id of ids) {
        categories[category as Category].serviceLikes += direct.get(`service:${id}`)?.like || 0;
        categories[category as Category].serviceSaves += direct.get(`service:${id}`)?.save || 0;
      }
      const serviceShares = await countShares(supabase, ids);
      const { count: categoryShares, error: categoryShareError } = await supabase
        .from('content_share_events')
        .select('id', { count: 'exact', head: true })
        .eq('content_type', 'category')
        .eq('content_id', category);
      if (categoryShareError) throw categoryShareError;
      categories[category as Category].serviceShares = serviceShares;
      categories[category as Category].shares = serviceShares + (categoryShares || 0);
    }

    const totals = Object.values(categories).reduce((acc, value) => ({
      likes: acc.likes + value.likes + value.serviceLikes,
      saves: acc.saves + value.saves + value.serviceSaves,
      shares: acc.shares + value.shares,
    }), { likes: 0, saves: 0, shares: 0 });

    return NextResponse.json({ categories, totals }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    console.error('Engagement summary failed', error);
    return NextResponse.json({ error: 'Unable to load engagement summary' }, { status: 500 });
  }
}
