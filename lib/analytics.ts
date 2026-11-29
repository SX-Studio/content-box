// Pure helpers for the pageview beacon. Kept free of server-only imports so the
// rules that protect privacy here are unit-tested.

const OWN_HOSTS = new Set(['content24market.space', 'www.content24market.space']);

// Sections whose second segment is a fixed page name, safe to keep verbatim.
const STATIC_CHILDREN = new Set(['legal', 'account']);

// Back-office pages are the operators' own visits, not audience.
const UNTRACKED = new Set(['admin', 'moderation', 'api']);

/**
 * Reduces a pathname to a route pattern, or null when it should not be counted.
 * `/box/BOX-ABC` → `/box/*`; `/invite/<token>` → `/invite/*`. An invite token is a
 * credential and a box/content id identifies a private space — neither is ever stored.
 */
export function routePattern(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const path = raw.split('?')[0].split('#')[0];
  if (!path.startsWith('/') || path.length > 300) return null;

  const segments = path.split('/').filter(Boolean);
  if (segments.length === 0) return '/';

  const first = segments[0].toLowerCase();
  if (!/^[a-z0-9-]{1,40}$/.test(first) || UNTRACKED.has(first)) return null;
  if (segments.length === 1) return `/${first}`;

  const second = segments[1].toLowerCase();
  if (segments.length === 2 && STATIC_CHILDREN.has(first) && /^[a-z0-9-]{1,40}$/.test(second)) {
    return `/${first}/${second}`;
  }
  return `/${first}/*`;
}

/** The referrer's hostname when it is another site; null for our own pages or junk. */
export function externalReferrerHost(raw: unknown): string | null {
  if (typeof raw !== 'string' || !raw || raw.length > 500) return null;
  try {
    const host = new URL(raw).hostname.toLowerCase();
    if (!host || OWN_HOSTS.has(host)) return null;
    return host.slice(0, 120);
  } catch {
    return null;
  }
}

/** A client-supplied random session id: opaque, bounded, never trusted as identity. */
export function cleanSessionId(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  return /^[A-Za-z0-9-]{8,64}$/.test(raw) ? raw : null;
}
