'use client';

import BeautyEngagement from './BeautyEngagement';
import { useEffect, useState } from 'react';
import { isPublicCount } from '@/lib/engagement-display';
import { getEngagementSummary } from '@/lib/engagement-client';

interface Props {
  categoryId: string;
  title?: string;
}

interface CategorySummary {
  likes: number;
  saves: number;
  shares: number;
  serviceLikes: number;
  serviceSaves: number;
  serviceShares: number;
}

const fmt = (n: number) => n >= 1000000 ? `${(n / 1000000).toFixed(1)}M+` : n >= 1000 ? `${(n / 1000).toFixed(1)}K+` : String(n);

export default function CategoryEngagement({ categoryId, title = 'Like or save this category' }: Props) {
  const [summary, setSummary] = useState<CategorySummary | null>(null);

  useEffect(() => {
    getEngagementSummary().then((data) => {
      const value = data?.categories?.[categoryId];
      if (value) setSummary(value);
    });
  }, [categoryId]);

  const totalLikes = (summary?.likes || 0) + (summary?.serviceLikes || 0);
  const totalShares = summary?.shares || 0;
  const totalSaves = (summary?.saves || 0) + (summary?.serviceSaves || 0);

  return (
    <div className="w-full max-w-2xl rounded-2xl border border-pink-100 bg-white/90 px-4 py-3 shadow-sm" aria-label={title}>
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
        <BeautyEngagement
          contentType="category"
          contentId={categoryId}
          title={`Kritika ${categoryId} beauty services`}
        />
        {(isPublicCount(totalLikes) || isPublicCount(totalShares) || isPublicCount(totalSaves)) && (
          <div className="flex items-center justify-center gap-3 text-[11px] text-gray-500" aria-label="Category totals including service engagement">
            {isPublicCount(totalLikes) && <span>❤️ {fmt(totalLikes)}</span>}
            {isPublicCount(totalShares) && <span>🔗 {fmt(totalShares)}</span>}
            {isPublicCount(totalSaves) && <span>💾 {fmt(totalSaves)}</span>}
          </div>
        )}
      </div>
    </div>
  );
}
