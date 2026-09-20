'use client';

import { useEffect } from 'react';
import { trackBooking, trackContact } from '@/lib/analytics';

export default function GA4ClickTracker() {
  useEffect(() => {
    const handleClick = (event: MouseEvent) => {
      const target = event.target as HTMLElement | null;
      const link = target?.closest('a') as HTMLAnchorElement | null;
      if (!link) return;

      const href = link.getAttribute('href') || '';
      const context = link.dataset.analyticsContext || link.textContent?.trim().slice(0, 80) || 'site';

      if (href.startsWith('tel:')) {
        trackContact('phone', context);
        return;
      }

      if (/^https:\/\/wa\.me\//i.test(href)) {
        trackContact('whatsapp', context);
        return;
      }

      if (href === '/booking' || href.startsWith('/booking?')) {
        trackBooking('start', { context });
      }
    };

    document.addEventListener('click', handleClick, true);
    return () => document.removeEventListener('click', handleClick, true);
  }, []);

  return null;
}
