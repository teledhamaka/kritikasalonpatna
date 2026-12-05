// src/components/blog/ViewCounter.tsx
'use client';

import { useEffect, useState } from 'react';
import { Eye } from 'lucide-react';
import { isPublicCount } from '@/lib/engagement-display';

interface ViewCounterProps {
  slug: string;
  /** Server-rendered value; prevents a flash of "0" before the POST resolves. */
  initialViews?: number;
  /** When true, shows "1,234 views" instead of "1,234". */
  detailed?: boolean;
  /** Article page only. Fires one deduplicated POST on mount. */
  increment?: boolean;
  /** Text color / sizing for the wrapper. Defaults to blue. */
  className?: string;
  /** Override the icon size if a caller needs a different scale. */
  iconSize?: number;
}

export default function ViewCounter({
  slug,
  initialViews = 0,
  detailed = false,
  increment = false,
  className = 'text-blue-500',
  iconSize,
}: ViewCounterProps) {
  const [views, setViews] = useState<number>(
    Number.isFinite(initialViews) && initialViews >= 0 ? initialViews : 0
  );

  useEffect(() => {
    if (!increment) return;

    let cancelled = false;

    (async () => {
      try {
        const res = await fetch(`/api/views/${encodeURIComponent(slug)}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          cache: 'no-store',
        });
        if (!res.ok) return;
        const data = await res.json();
        if (!cancelled && typeof data?.views === 'number') {
          setViews(data.views);
        }
      } catch {
        // View counting is non-critical; keep the initial value.
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [slug, increment]);

  const size = iconSize ?? (detailed ? 16 : 14);

  // The view is still counted above; the number is shown once it is meaningful.
  if (!isPublicCount(views)) return null;

  return (
    <span
      className={`inline-flex items-center gap-1 ${className}`}
      aria-label={`${views.toLocaleString('en-IN')} views`}
    >
      <Eye size={size} aria-hidden="true" />
      <span>
        {views.toLocaleString('en-IN')}
        {detailed ? ' views' : ''}
      </span>
    </span>
  );
}