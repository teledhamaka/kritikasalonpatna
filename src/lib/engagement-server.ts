import { createHash, randomUUID } from 'node:crypto';
import { cookies } from 'next/headers';
import { createServerClient } from '@/lib/supabase/server';
import { createServerSupabaseClient } from '@/lib/supabase-server';

export type EngagementContentType = 'service' | 'blog' | 'category';
export type EngagementAction = 'like' | 'save';

// Shares are stored separately in content_share_events so the existing
// content_engagement action constraint remains backward compatible.

const COOKIE_NAME = 'beauty_visitor_id';
const COOKIE_MAX_AGE = 60 * 60 * 24 * 365;

function secret() {
  return process.env.ENGAGEMENT_HASH_SECRET || process.env.SUPABASE_SERVICE_ROLE_KEY || 'change-me';
}

export async function getActorHash() {
  const cookieStore = await cookies();
  let visitorId = cookieStore.get(COOKIE_NAME)?.value;
  if (!visitorId) visitorId = randomUUID();

  const authClient = await createServerClient();
  const { data: { user } } = await authClient.auth.getUser();
  const identity = user?.id ? `user:${user.id}` : `visitor:${visitorId}`;

  const actorHash = createHash('sha256').update(`${secret()}:${identity}`).digest('hex');

  return { actorHash, shouldSetCookie: !cookieStore.get(COOKIE_NAME), visitorId };
}

export function applyVisitorCookie(response: Response, visitorId: string, shouldSetCookie: boolean) {
  if (!shouldSetCookie) return response;
  response.headers.append(
    'Set-Cookie',
    `${COOKIE_NAME}=${encodeURIComponent(visitorId)}; Path=/; Max-Age=${COOKIE_MAX_AGE}; HttpOnly; Secure; SameSite=Lax`
  );
  return response;
}

export async function getEngagementState(
  contentType: EngagementContentType,
  contentId: string,
  // Pass the hash computed by the caller. Without this, a first-time visitor
  // (no cookie yet) gets a *different* random visitor id on every call within
  // the same request, so the "liked" state read back never matches the row
  // that was just written.
  knownActorHash?: string,
) {
  const supabase = createServerSupabaseClient();
  const actorHash = knownActorHash ?? (await getActorHash()).actorHash;

  const [{ data: rows }, { data: mine }] = await Promise.all([
    supabase.from('content_engagement_counts').select('action,count').eq('content_type', contentType).eq('content_id', contentId),
    supabase.from('content_engagement').select('action').eq('content_type', contentType).eq('content_id', contentId).eq('visitor_hash', actorHash),
  ]);

  const counts: { like: number; save: number; share: number } = { like: 0, save: 0, share: 0 };
  const { count: shareCount } = await supabase
    .from('content_share_events')
    .select('id', { count: 'exact', head: true })
    .eq('content_type', contentType)
    .eq('content_id', contentId);
  counts.share = shareCount || 0;
  for (const row of rows || []) {
    if (row.action === 'like' || row.action === 'save') counts[row.action as EngagementAction] = Number(row.count) || 0;
  }
  const mineSet = new Set((mine || []).map((r: { action: string }) => r.action));
  return { counts, liked: mineSet.has('like'), saved: mineSet.has('save') };
}

export async function toggleEngagement(
  contentType: EngagementContentType,
  contentId: string,
  action: EngagementAction,
  enabled: boolean,
) {
  const supabase = createServerSupabaseClient();
  const identity = await getActorHash();

  if (enabled) {
    const { error } = await supabase.from('content_engagement').upsert({
      content_type: contentType,
      content_id: contentId,
      action,
      visitor_hash: identity.actorHash,
    }, { onConflict: 'content_type,content_id,action,visitor_hash', ignoreDuplicates: true });
    if (error) throw error;
  } else {
    const { error } = await supabase.from('content_engagement')
      .delete()
      .eq('content_type', contentType)
      .eq('content_id', contentId)
      .eq('action', action)
      .eq('visitor_hash', identity.actorHash);
    if (error) throw error;
  }

  return { ...identity, state: await getEngagementState(contentType, contentId, identity.actorHash) };
}
