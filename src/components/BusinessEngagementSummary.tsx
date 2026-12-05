'use client';

import { Heart, Share2, Bookmark } from 'lucide-react';
import { useEffect, useState } from 'react';
import { isPublicCount } from '@/lib/engagement-display';
import { getEngagementSummary } from '@/lib/engagement-client';

interface Totals { likes: number; saves: number; shares: number }

const fmt = (n: number) => n >= 1000000 ? `${(n / 1000000).toFixed(1)}M+` : n >= 1000 ? `${(n / 1000).toFixed(1)}K+` : String(n);

export default function BusinessEngagementSummary() {
  const [totals, setTotals] = useState<Totals>({ likes: 0, saves: 0, shares: 0 });

  useEffect(() => {
    getEngagementSummary().then((data) => { if (data?.totals) setTotals(data.totals); });
  }, []);

  const tiles = [
    { key: 'likes', value: totals.likes, label: 'Likes', Icon: Heart, box: 'border-rose-100', icon: 'text-rose-500' },
    { key: 'shares', value: totals.shares, label: 'Shares', Icon: Share2, box: 'border-pink-100', icon: 'text-pink-600' },
    { key: 'saves', value: totals.saves, label: 'Saves', Icon: Bookmark, box: 'border-purple-100', icon: 'text-purple-600' },
  ].filter(tile => isPublicCount(tile.value));

  if (tiles.length === 0) return null;

  return (
    <div className="flex flex-wrap justify-center gap-2 max-w-xl mx-auto" aria-label="Kritika Salon community engagement">
      {tiles.map(({ key, value, label, Icon, box, icon }) => (
        <div key={key} className={`min-w-[6.5rem] rounded-2xl border ${box} bg-white px-3 py-3 text-center shadow-sm`}>
          <Icon className={`w-4 h-4 mx-auto ${icon} mb-1`} />
          <div className="font-bold text-gray-900">{fmt(value)}</div>
          <div className="text-[11px] text-gray-500">{label}</div>
        </div>
      ))}
    </div>
  );
}
