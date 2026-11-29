import { createHash, timingSafeEqual } from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import { admin } from '@/lib/supabase/admin';
import { getConfig } from '@/lib/config';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const digest = (s: string) => createHash('sha256').update(s).digest();

// Aggregate visitor counts for the owner's control room, read server-to-server.
// Guarded by a bearer secret held in app_config (`stats_api_secret`); with no secret
// set the endpoint does not exist. Returns counts, route patterns, referrer hosts and
// countries only — nothing that identifies a participant.
export async function GET(req: NextRequest) {
  const secret = await getConfig<string | undefined>('stats_api_secret');
  if (typeof secret !== 'string' || secret.length < 24) {
    return NextResponse.json({ ok: false, error: 'Not found' }, { status: 404 });
  }

  const header = req.headers.get('authorization') || '';
  const given = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
  if (!given || !timingSafeEqual(digest(given), digest(secret))) {
    return NextResponse.json({ ok: false, error: 'Unauthorized' }, { status: 401 });
  }

  const { data, error } = await admin().rpc('visitor_stats');
  if (error) {
    console.error('[stats/visitors] rpc failed:', error.message);
    return NextResponse.json({ ok: false, error: 'Stats unavailable' }, { status: 500 });
  }
  return NextResponse.json(data, { headers: { 'Cache-Control': 'no-store' } });
}
