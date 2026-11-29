import { describe, it, expect } from 'vitest';
import { cleanSessionId, externalReferrerHost, routePattern } from '@/lib/analytics';

describe('routePattern', () => {
  it('keeps top-level pages', () => {
    expect(routePattern('/')).toBe('/');
    expect(routePattern('/login')).toBe('/login');
    expect(routePattern('/login?next=/box/BOX-1#x')).toBe('/login');
  });

  it('never stores an invite token or a box/content id', () => {
    expect(routePattern('/invite/9f3c1a7e5b2d4c6f8a0b')).toBe('/invite/*');
    expect(routePattern('/box/BOX-ABCDEFGH')).toBe('/box/*');
    expect(routePattern('/box/BOX-ABCDEFGH/content/CNT-1')).toBe('/box/*');
  });

  it('keeps fixed child pages of static sections', () => {
    expect(routePattern('/legal/terms')).toBe('/legal/terms');
    expect(routePattern('/legal/terms/extra')).toBe('/legal/*');
  });

  it('does not count back-office or API paths', () => {
    expect(routePattern('/admin')).toBeNull();
    expect(routePattern('/admin/users')).toBeNull();
    expect(routePattern('/api/me')).toBeNull();
  });

  it('rejects junk', () => {
    expect(routePattern(undefined)).toBeNull();
    expect(routePattern('https://evil.example/x')).toBeNull();
    expect(routePattern('/' + 'a'.repeat(400))).toBeNull();
    expect(routePattern('/<script>')).toBeNull();
  });
});

describe('externalReferrerHost', () => {
  it('returns only the host of another site', () => {
    expect(externalReferrerHost('https://www.google.com/search?q=secret')).toBe('www.google.com');
  });
  it('drops our own pages and junk', () => {
    expect(externalReferrerHost('https://content24market.space/invite/abc')).toBeNull();
    expect(externalReferrerHost('')).toBeNull();
    expect(externalReferrerHost('not a url')).toBeNull();
  });
});

describe('cleanSessionId', () => {
  it('accepts a uuid and rejects anything else', () => {
    expect(cleanSessionId('3f2b8c1e-7a4d-4e9b-9c1f-0a2b3c4d5e6f')).toBe('3f2b8c1e-7a4d-4e9b-9c1f-0a2b3c4d5e6f');
    expect(cleanSessionId('short')).toBeNull();
    expect(cleanSessionId("x'; drop table page_view;--")).toBeNull();
    expect(cleanSessionId(42)).toBeNull();
  });
});
