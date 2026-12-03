// src/app/api/newsletter/subscribe/route.ts
import { NextRequest, NextResponse } from 'next/server';
import { createServerClient } from '@/lib/supabase/server';
import { isValidEmail, normalizeEmail, rateLimit } from '@/lib/api-helpers';

export async function POST(request: NextRequest) {
  const limited = rateLimit(request, 'newsletter', 5, 60 * 60_000);
  if (!limited.allowed) return limited.response;

  try {
    const body = await request.json().catch(() => null);
    const email = normalizeEmail(body?.email); // lower-cased so A@x.com and a@x.com are one subscriber

    if (!isValidEmail(email)) {
      return NextResponse.json({ error: 'Invalid email' }, { status: 400 });
    }

    const supabase = await createServerClient();
    const { error } = await supabase
      .from('newsletter_subscribers')
      .insert({ email, subscribed_at: new Date().toISOString() });

    if (error) {
      if (error.code === '23505') return NextResponse.json({ message: 'Already subscribed' });
      throw error;
    }

    // TODO: send welcome e-mail via Resend/SendGrid
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Newsletter subscribe failed:', error);
    return NextResponse.json({ error: 'Could not subscribe right now. Please try again.' }, { status: 500 });
  }
}
