import { NextRequest, NextResponse } from 'next/server';
import { admin } from '@/lib/supabase/admin';
import { cleanSessionId, externalReferrerHost, routePattern } from '@/lib/analytics';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

// First-party pageview beacon. Stores a route pattern, the external referrer host and
// a coarse country — never an id, a token, an IP or anything tied to an account.
// Best-effort: analytics must never break or slow a page, so every failure is a 204.
export async function POST(req: NextRequest) {
  try {
    const text = await req.text();
    if (text.length <= 2000) {
      const body = JSON.parse(text) as Record<string, unknown>;
      const path = routePattern(body.path);
      if (path) {
        const country = req.headers.get('x-vercel-ip-country');
        await admin().from('page_view').insert({
          path,
          referrer_host: externalReferrerHost(body.referrer),
          country: country && /^[A-Za-z]{2}$/.test(country) ? country.toUpperCase() : null,
          session_id: cleanSessionId(body.sid),
        });
      }
    }
  } catch {
    /* swallow: the client fires this and never reads the answer */
  }
  return new NextResponse(null, { status: 204 });
}
