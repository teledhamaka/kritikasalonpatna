import { NextRequest, NextResponse } from 'next/server';
import { getEngagementState, toggleEngagement, EngagementAction, EngagementContentType, applyVisitorCookie } from '@/lib/engagement-server';

const TYPES = new Set<EngagementContentType>(['service', 'blog', 'category']);
const ACTIONS = new Set<EngagementAction>(['like', 'save']);

function validContentType(value: unknown): value is EngagementContentType { return typeof value === 'string' && TYPES.has(value as EngagementContentType); }
function validAction(value: unknown): value is EngagementAction { return typeof value === 'string' && ACTIONS.has(value as EngagementAction); }
function cleanId(value: unknown) { return typeof value === 'string' ? value.trim().slice(0, 200) : ''; }

export async function GET(request: NextRequest) {
  const type = request.nextUrl.searchParams.get('contentType');
  const id = cleanId(request.nextUrl.searchParams.get('contentId'));
  if (!validContentType(type) || !id) return NextResponse.json({ error: 'Invalid content' }, { status: 400 });
  try {
    return NextResponse.json(await getEngagementState(type, id));
  } catch (error) {
    console.error('Engagement GET failed', error);
    return NextResponse.json({ error: 'Unable to load engagement' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const contentType = body?.contentType;
    const contentId = cleanId(body?.contentId);
    const action = body?.action;
    const enabled = body?.enabled;
    if (!validContentType(contentType) || !contentId || !validAction(action) || typeof enabled !== 'boolean') {
      return NextResponse.json({ error: 'Invalid engagement request' }, { status: 400 });
    }
    const result = await toggleEngagement(contentType, contentId, action, enabled);
    const response = NextResponse.json({ success: true, ...result.state });
    return applyVisitorCookie(response, result.visitorId, result.shouldSetCookie);
  } catch (error) {
    console.error('Engagement POST failed', error);
    return NextResponse.json({ error: 'Unable to update engagement' }, { status: 500 });
  }
}
