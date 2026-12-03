// src/app/api/blog/search/route.ts
// Searches the posts the public blog actually serves (blogData.json + published `blog_posts`).
// Response items use the camelCase shape components/blog/SearchBar.tsx renders:
//   { slug, title, excerpt, coverImage, category: { name, color }, readTime, publishedAt }
import { NextRequest, NextResponse } from 'next/server';
import { rateLimit } from '@/lib/api-helpers';
import { searchPosts } from '@/lib/blog-source';

export async function GET(request: NextRequest) {
  const limited = rateLimit(request, 'blog-search', 30, 60_000);
  if (!limited.allowed) return limited.response;

  try {
    const params = request.nextUrl.searchParams;
    const query = (params.get('q') || '').replace(/\s+/g, ' ').trim().slice(0, 80);
    if (query.length < 2) return NextResponse.json({ results: [] });

    const categories = (params.get('categories') || '').split(',').map(c => c.trim()).filter(Boolean).slice(0, 10);
    const results = await searchPosts(query, { categories, limit: 10 });

    return NextResponse.json({
      results: results.map(({ slug, title, excerpt, coverImage, category, readTime, publishedAt }) => ({
        slug, title, excerpt, coverImage, category: { name: category.name, color: category.color }, readTime, publishedAt,
      })),
    });
  } catch (error) {
    console.error('Blog search failed:', error);
    return NextResponse.json({ results: [], error: 'Search failed' }, { status: 500 });
  }
}
