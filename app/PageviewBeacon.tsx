'use client';

import { useEffect } from 'react';
import { usePathname } from 'next/navigation';

// A random id that lives only as long as the tab. It lets the server count visits
// without a cookie and without knowing who is visiting.
function tabSession(): string {
  try {
    let id = sessionStorage.getItem('c24_sid');
    if (!id) {
      id = crypto.randomUUID();
      sessionStorage.setItem('c24_sid', id);
    }
    return id;
  } catch {
    return '';
  }
}

export default function PageviewBeacon() {
  const pathname = usePathname();

  useEffect(() => {
    try {
      const payload = JSON.stringify({ path: pathname, referrer: document.referrer || '', sid: tabSession() });
      if (navigator.sendBeacon) {
        navigator.sendBeacon('/api/track', new Blob([payload], { type: 'application/json' }));
      } else {
        fetch('/api/track', { method: 'POST', body: payload, keepalive: true }).catch(() => {});
      }
    } catch {
      /* counting visits must never break a page */
    }
  }, [pathname]);

  return null;
}
