// src/app/api/engagement/route.ts
// Generic like / save for services, categories and blog posts.
import { NextRequest, NextResponse } from 'next/server';
import { getEngagementState, toggleEngagement, EngagementAction, applyVisitorCookie } from '@/lib/engagement-server';
import { cleanContentId, isContentType, isKnownContent } from '@/lib/engagement-content';
import { rateLimit } from '@/lib/api-helpers';

const ACTIONS = new Set<EngagementAction>(['like', 'save']);
const validAction = (value: unknown): value is EngagementAction =>
  typeof value === 'string' && ACTIONS.has(value as EngagementAction);

export async function GET(request: NextRequest) {
  const type = request.nextUrl.searchParams.get('contentType');
  const id = cleanContentId(request.nextUrl.searchParams.get('contentId'));
  if (!isContentType(type) || !id) return NextResponse.json({ error: 'Invalid content' }, { status: 400 });

  try {
    return NextResponse.json(await getEngagementState(type, id));
  } catch (error) {
    console.error('Engagement GET failed', error);
    return NextResponse.json({ error: 'Unable to load engagement' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  const limited = rateLimit(request, 'engagement', 60, 60_000);
  if (!limited.allowed) return limited.response;

  try {
    const body = await request.json().catch(() => null);
    const contentType = body?.contentType;
    const contentId = cleanContentId(body?.contentId);
    const action = body?.action;
    const enabled = body?.enabled;

    if (!isContentType(contentType) || !contentId || !validAction(action) || typeof enabled !== 'boolean') {
      return NextResponse.json({ error: 'Invalid engagement request' }, { status: 400 });
    }
    if (!(await isKnownContent(contentType, contentId))) {
      return NextResponse.json({ error: 'Unknown content' }, { status: 404 });
    }

    const result = await toggleEngagement(contentType, contentId, action, enabled);
    const response = NextResponse.json({ success: true, ...result.state });
    return applyVisitorCookie(response, result.visitorId, result.shouldSetCookie);
  } catch (error) {
    console.error('Engagement POST failed', error);
    return NextResponse.json({ error: 'Unable to update engagement' }, { status: 500 });
  }
}
