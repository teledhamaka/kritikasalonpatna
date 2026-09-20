'use client';

import { Heart, Share2, Bookmark } from 'lucide-react';
import { useEffect, useState } from 'react';

interface Totals { likes: number; saves: number; shares: number }

const fmt = (n: number) => n >= 1000000 ? `${(n / 1000000).toFixed(1)}M+` : n >= 1000 ? `${(n / 1000).toFixed(1)}K+` : String(n);

export default function BusinessEngagementSummary() {
  const [totals, setTotals] = useState<Totals>({ likes: 0, saves: 0, shares: 0 });

  useEffect(() => {
    fetch('/api/engagement/summary', { cache: 'no-store' })
      .then((r) => r.ok ? r.json() : null)
      .then((data) => { if (data?.totals) setTotals(data.totals); })
      .catch(() => {});
  }, []);

  return (
    <div className="grid grid-cols-3 gap-2 max-w-xl mx-auto" aria-label="Kritika Salon community engagement">
      <div className="rounded-2xl border border-rose-100 bg-white px-3 py-3 text-center shadow-sm">
        <Heart className="w-4 h-4 mx-auto text-rose-500 mb-1" />
        <div className="font-bold text-gray-900">{fmt(totals.likes)}</div>
        <div className="text-[11px] text-gray-500">Likes</div>
      </div>
      <div className="rounded-2xl border border-pink-100 bg-white px-3 py-3 text-center shadow-sm">
        <Share2 className="w-4 h-4 mx-auto text-pink-600 mb-1" />
        <div className="font-bold text-gray-900">{fmt(totals.shares)}</div>
        <div className="text-[11px] text-gray-500">Shares</div>
      </div>
      <div className="rounded-2xl border border-purple-100 bg-white px-3 py-3 text-center shadow-sm">
        <Bookmark className="w-4 h-4 mx-auto text-purple-600 mb-1" />
        <div className="font-bold text-gray-900">{fmt(totals.saves)}</div>
        <div className="text-[11px] text-gray-500">Saves</div>
      </div>
    </div>
  );
}
