// src/app/blog/page.tsx

import Link from 'next/link';
import MobileBottomNav from '@/components/MobileBottomNav';
import BlogCard from '@/components/blog/BlogCard';
import SearchBar from '@/components/blog/SearchBar';
import { getAllPosts } from '@/lib/blog';
import { getViewCounts } from '@/lib/blog/views-server';
import { createAdminClient } from '@/lib/supabase/admin';
import blogData from './blogData.json';

const SITE_URL = 'https://www.kritikasalonpatna.com';

// Short revalidation so newly-liked posts refresh quickly on the list.
// (Was 3600; 60s keeps engagement visible without hammering Supabase.)
export const revalidate = 60;

interface SearchParams {
  search?: string;
}

type AuthorRecord = {
  id?: string;
  name?: string;
  avatar?: string;
  bio?: string;
};

type CategoryRecord = {
  id?: string;
  name?: string;
  color?: string;
  icon?: string;
};

function resolveAuthor(raw: unknown): AuthorRecord {
  if (raw && typeof raw === 'object') {
    const r = raw as AuthorRecord;
    return {
      id: r.id,
      name: r.name || 'Kritika Salon Team',
      avatar: r.avatar || '/images/Kritikasalon_logo.webp',
      bio: r.bio || '',
    };
  }
  if (typeof raw === 'string' && raw in blogData.authors) {
    const a = (blogData.authors as Record<string, AuthorRecord>)[raw];
    return {
      id: a.id || raw,
      name: a.name || 'Kritika Salon Team',
      avatar: a.avatar || '/images/Kritikasalon_logo.webp',
      bio: a.bio || '',
    };
  }
  return {
    id: 'team',
    name: 'Kritika Salon Team',
    avatar: '/images/Kritikasalon_logo.webp',
    bio: '',
  };
}

function resolveCategory(raw: unknown): CategoryRecord {
  if (raw && typeof raw === 'object') {
    const r = raw as CategoryRecord;
    return {
      id: r.id,
      name: r.name || 'Beauty',
      color: r.color || 'pink',
      icon: r.icon,
    };
  }
  if (typeof raw === 'string') {
    const found = (blogData.categories as CategoryRecord[]).find(
      (c) => c.id === raw
    );
    if (found) {
      return {
        id: found.id,
        name: found.name || 'Beauty',
        color: found.color || 'pink',
        icon: found.icon,
      };
    }
    return {
      id: raw,
      name: raw
        .split('-')
        .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
        .join(' '),
      color: 'pink',
    };
  }
  return { id: 'general', name: 'Beauty', color: 'pink' };
}

/**
 * Real like + share counts from the engagement store.
 * The blog card previously read `post.likes` from blogData.json (always 0),
 * because likes actually live in content_engagement / content_share_events.
 */
async function getEngagementCounts(
  slugs: string[]
): Promise<Record<string, { likes: number; shares: number }>> {
  const fallback: Record<string, { likes: number; shares: number }> = {};
  for (const slug of slugs) fallback[slug] = { likes: 0, shares: 0 };
  if (slugs.length === 0) return fallback;

  try {
    const supabase = createAdminClient();

    const [likesRes, sharesRes] = await Promise.all([
      supabase
        .from('content_engagement_counts')
        .select('content_id,action,count')
        .eq('content_type', 'blog')
        .in('content_id', slugs)
        .in('action', ['like', 'save']),
      supabase
        .from('content_share_events')
        .select('content_id')
        .eq('content_type', 'blog')
        .in('content_id', slugs),
    ]);

    if (likesRes.error) {
      console.error(
        '[blog-list] engagement counts read failed:',
        likesRes.error.message
      );
    }
    if (sharesRes.error) {
      console.error(
        '[blog-list] share events read failed:',
        sharesRes.error.message
      );
    }

    for (const row of likesRes.data ?? []) {
      if (row.action === 'like' && fallback[row.content_id]) {
        fallback[row.content_id].likes = Number(row.count) || 0;
      }
    }
    for (const row of sharesRes.data ?? []) {
      if (fallback[row.content_id]) {
        fallback[row.content_id].shares += 1;
      }
    }
  } catch (error) {
    console.error('[blog-list] engagement counts exception:', error);
  }

  return fallback;
}

export async function generateMetadata({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const params = await searchParams;
  const isSearch = Boolean(params.search);

  return {
    title: 'Beauty Blog - Expert Tips & Trends | Patna Salon',
    description:
      'Latest beauty tips, hair care, makeup tutorials and beauty advice from Kritika Ladies Beauty Parlour, Patna.',
    keywords:
      'beauty blog patna, hair care tips, makeup tutorials, skin care, bridal beauty',
    alternates: {
      canonical: `${SITE_URL}/blog`,
    },
    robots: isSearch
      ? { index: false, follow: true }
      : { index: true, follow: true },
  };
}

export default async function BlogPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const params = await searchParams;

  const posts = await getAllPosts();
  const slugs = posts.map((p) => p.slug);

  // Views and engagement are two independent stores; fetch both in parallel.
  const [viewCounts, engagementCounts] = await Promise.all([
    getViewCounts(slugs),
    getEngagementCounts(slugs),
  ]);

  let filteredPosts = posts;

  if (params.search) {
    const query = params.search.trim().toLowerCase();

    if (query) {
      filteredPosts = posts.filter((post) => {
        const titleMatch = post.title.toLowerCase().includes(query);
        const excerptMatch = post.excerpt.toLowerCase().includes(query);
        const tagMatch = post.tags?.some((tag) =>
          tag.toLowerCase().includes(query)
        );
        const resolvedCategory = resolveCategory(post.category);
        const categoryMatch = resolvedCategory.name
          ?.toLowerCase()
          .includes(query);

        return titleMatch || excerptMatch || tagMatch || categoryMatch;
      });
    }
  }

  const featuredPosts = filteredPosts.filter((post) => post.featured);
  const regularPosts = filteredPosts.filter((post) => !post.featured);

  const transformPostForCard = (post: (typeof posts)[number]) => {
    const author = resolveAuthor(post.author);
    const category = resolveCategory(post.category);
    const engagement = engagementCounts[post.slug] ?? {
      likes: 0,
      shares: 0,
    };

    return {
      slug: post.slug,
      title: post.title,
      excerpt: post.excerpt,
      coverImage: post.coverImage || '/images/all-services.webp',

      category: {
        name: category.name || 'Beauty',
        color: category.color || 'pink',
      },

      author: {
        name: author.name || 'Kritika Salon Team',
        avatar: author.avatar || '/images/Kritikasalon_logo.webp',
      },

      readTime: post.readTime || 5,

      views: viewCounts[post.slug] ?? 0,
      // Reads content_engagement_counts, not blogData.json.
      likes: engagement.likes,

      publishedAt: post.publishedAt,
      featured: post.featured || false,
    };
  };

  const categoryPills = Array.from(
    new Map(
      posts.map((p) => {
        const c = resolveCategory(p.category);
        return [c.id, c] as const;
      })
    ).values()
  )
    .filter(
      (c): c is CategoryRecord & { id: string; name: string } =>
        !!c.id && !!c.name
    )
    .sort((a, b) => a.name.localeCompare(b.name));

  return (
    <div className="min-h-screen bg-linear-to-br from-pink-50 via-purple-50 to-blue-50">
      <div className="container mx-auto px-4 py-12">

        {/* HERO */}
        <section className="text-center mb-16">
          <div className="inline-flex items-center gap-2 bg-white/90 backdrop-blur-sm px-6 py-3 rounded-full shadow-lg mb-6 border border-pink-200">
            <span className="text-xl">💖</span>
            <span className="text-sm font-semibold text-gray-700">
              Bhootnath Road, Patna
            </span>
          </div>

          <h1 className="text-5xl md:text-6xl font-bold mb-4 bg-linear-to-r from-pink-600 via-purple-600 to-blue-600 bg-clip-text text-transparent">
            ✨ Beauty &amp; You ✨
          </h1>

          <p className="text-xl text-gray-700 max-w-2xl mx-auto mb-8">
            Your trusted friend for beauty secrets, trends,
            and expert advice from Kritika Ladies Beauty
            Parlour, Patna
          </p>

          <div className="flex flex-wrap justify-center gap-3">
            {[
              { icon: '⭐', text: 'Expert Beauty Advice' },
              { icon: '❤️', text: 'Beauty Tips & Guides' },
              { icon: '👑', text: 'Professional Insights' },
              { icon: '💎', text: 'Patna Beauty Trends' },
            ].map((item) => (
              <span
                key={item.text}
                className="px-4 py-2 bg-white rounded-full border border-pink-200 text-sm font-medium flex items-center gap-2"
              >
                <span className="text-lg">{item.icon}</span>
                {item.text}
              </span>
            ))}
          </div>
        </section>

        {/* SEARCH */}
        <div className="mb-12 bg-white rounded-3xl shadow-2xl p-6 border border-pink-100 max-w-2xl mx-auto">
          <SearchBar />

          <div className="flex items-center justify-between mt-4 text-sm text-gray-600">
            <span>
              <strong className="text-pink-600 text-lg">
                {filteredPosts.length}
              </strong>{' '}
              beauty articles
            </span>

            <span className="flex items-center gap-2 bg-green-50 px-3 py-1 rounded-full">
              <span className="w-2 h-2 bg-green-500 rounded-full animate-pulse" />
              Fresh Content
            </span>
          </div>
        </div>

        {/* CATEGORIES */}
        <div className="mb-8 flex flex-wrap gap-2 justify-center">
          <Link
            href="/blog"
            className="px-4 py-2 rounded-full text-sm font-medium bg-pink-500 text-white transition-colors"
          >
            All
          </Link>

          {categoryPills.map((category) => (
            <Link
              key={category.id}
              href={`/blog/category/${category.id}`}
              className="px-4 py-2 bg-white border border-pink-200 rounded-full text-sm font-medium hover:bg-pink-50 transition-colors flex items-center gap-2"
            >
              {category.icon && <span>{category.icon}</span>}
              {category.name}
            </Link>
          ))}
        </div>

        {/* FEATURED POSTS */}
        {featuredPosts.length > 0 && (
          <section className="mb-16">
            <div className="text-center mb-8">
              <span className="inline-flex items-center gap-2 px-6 py-3 bg-linear-to-r from-pink-500 to-purple-500 text-white rounded-full text-sm font-bold">
                <span className="text-lg">🔥</span>
                TRENDING NOW - MUST READ!
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
              {featuredPosts.map((post) => (
                <BlogCard
                  key={post.slug}
                  post={transformPostForCard(post)}
                />
              ))}
            </div>
          </section>
        )}

        {/* REGULAR POSTS */}
        {regularPosts.length > 0 && (
          <section>
            <h2 className="text-3xl font-bold mb-8 text-gray-800">
              Latest Articles
            </h2>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
              {regularPosts.map((post) => (
                <BlogCard
                  key={post.slug}
                  post={transformPostForCard(post)}
                />
              ))}
            </div>
          </section>
        )}

        {/* EMPTY STATE */}
        {filteredPosts.length === 0 && (
          <div className="text-center py-20 bg-white rounded-3xl shadow-xl">
            <div className="text-6xl mb-4">😔</div>
            <h3 className="text-2xl font-bold text-gray-700 mb-2">
              No articles found
            </h3>
            <p className="text-gray-500">
              Try different keywords or browse our categories
            </p>
          </div>
        )}

        {/* CTA */}
        <section className="mt-20 bg-linear-to-r from-pink-500 via-purple-500 to-blue-500 rounded-3xl p-12 text-center text-white">
          <h2 className="text-4xl font-bold mb-4">
            Ready For Your Glow Up? ✨
          </h2>
          <p className="text-xl mb-8 opacity-95">
            Discover beauty services at Kritika Ladies
            Beauty Parlour, Bhootnath Road, Patna
          </p>

          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <a
              href="/booking"
              className="px-8 py-4 bg-white text-pink-600 rounded-full font-bold hover:shadow-2xl transition-all text-lg flex items-center justify-center gap-2"
            >
              <span>💖</span>
              Book Your Appointment
            </a>

            <a
              href="tel:+91-9650461390"
              className="px-8 py-4 bg-transparent border-2 border-white rounded-full font-bold hover:bg-white hover:text-pink-600 transition-all text-lg flex items-center justify-center gap-2"
            >
              <span>📞</span>
              Call Us Now
            </a>
          </div>
        </section>

        <MobileBottomNav />
      </div>
    </div>
  );
}