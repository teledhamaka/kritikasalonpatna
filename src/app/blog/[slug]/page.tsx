// src/app/blog/[slug]/page.tsx

import type { Metadata } from 'next';
import { permanentRedirect } from 'next/navigation';
import Link from 'next/link';
import BlogPostClient from './BlogPostClient';

import {
  getAllRawPosts,
  getPostBySlug,
  getCanonicalUrl,
  getAbsoluteImageUrl,
} from '@/lib/blog';
import { createAdminClient } from '@/lib/supabase/admin';

const SITE_URL = 'https://www.kritikasalonpatna.com';

interface PageProps {
  params: Promise<{ slug: string }>;
}

export const dynamicParams = true;

/* ------------------------------------------------------------------ */
/* Helpers — coerce messy JSON values into safe strings               */
/* ------------------------------------------------------------------ */

function safeString(v: unknown, fallback: string): string {
  return typeof v === 'string' && v.trim() ? v : fallback;
}

function extractAuthorId(author: unknown): string {
  if (typeof author === 'string' && author.trim()) return author;
  if (author && typeof author === 'object') {
    const obj = author as Record<string, unknown>;
    if (typeof obj.id === 'string' && obj.id.trim()) return obj.id;
    if (typeof obj.name === 'string' && obj.name.trim()) {
      const slug = obj.name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '')
        .slice(0, 40);
      if (slug) return slug;
    }
  }
  return 'parvatikumari';
}

function extractAuthorField(
  author: unknown,
  field: 'name' | 'avatar' | 'bio',
  fallback: string
): string {
  if (author && typeof author === 'object') {
    const obj = author as Record<string, unknown>;
    if (typeof obj[field] === 'string' && (obj[field] as string).trim()) {
      return obj[field] as string;
    }
  }
  return fallback;
}

function extractCategoryId(category: unknown): string {
  if (typeof category === 'string' && category.trim()) return category;
  if (category && typeof category === 'object') {
    const obj = category as Record<string, unknown>;
    if (typeof obj.id === 'string' && obj.id.trim()) return obj.id;
  }
  return 'general';
}

function extractCategoryField(
  category: unknown,
  field: 'name' | 'color' | 'icon',
  fallback: string
): string {
  if (category && typeof category === 'object') {
    const obj = category as Record<string, unknown>;
    if (typeof obj[field] === 'string' && (obj[field] as string).trim()) {
      return obj[field] as string;
    }
  }
  return fallback;
}

/**
 * Reads the live like count from the engagement store.
 * `post.likes` comes from blogData.json (always 0) — this overrides it
 * with the aggregate from content_engagement_counts so the like button
 * renders with the correct initial state.
 */
async function getPostLikeCount(slug: string): Promise<number> {
  try {
    const supabase = createAdminClient();
    const { data, error } = await supabase
      .from('content_engagement_counts')
      .select('count')
      .eq('content_type', 'blog')
      .eq('content_id', slug)
      .eq('action', 'like')
      .maybeSingle();

    if (error) {
      console.error('[blog-post] like count read failed:', error.message);
      return 0;
    }
    return data?.count ? Number(data.count) : 0;
  } catch (error) {
    console.error('[blog-post] like count exception:', error);
    return 0;
  }
}

/* ------------------------------------------------------------------ */
/* Static params + metadata                                            */
/* ------------------------------------------------------------------ */

export async function generateStaticParams() {
  const posts = await getAllRawPosts();
  return posts.map((post) => ({ slug: post.slug }));
}

export async function generateMetadata(
  { params }: PageProps
): Promise<Metadata> {
  const { slug } = await params;
  const post = await getPostBySlug(slug);

  if (!post) {
    return {
      title: 'Blog Article Not Found | Kritika Salon Patna',
      description: 'The requested beauty article could not be found.',
      robots: { index: false, follow: false },
    };
  }

  const seoTitle = post.seo?.metaTitle || post.title;
  const seoDescription = post.seo?.metaDescription || post.excerpt;
  const canonical = post.seo?.canonicalUrl || getCanonicalUrl(post.slug);
  const image = getAbsoluteImageUrl(
    post.seo?.openGraph?.image || post.coverImage
  );

  const authorName = extractAuthorField(
    post.author,
    'name',
    'Kritika Salon Team'
  );

  const categoryName = extractCategoryField(
    post.category,
    'name',
    'Beauty'
  );

  return {
    title: seoTitle,
    description: seoDescription,
    keywords: post.seo?.keywords || post.tags,

    alternates: { canonical },

    robots: {
      index: true,
      follow: true,
      googleBot: {
        index: true,
        follow: true,
        'max-image-preview': 'large',
        'max-snippet': -1,
        'max-video-preview': -1,
      },
    },

    openGraph: {
      title: post.seo?.openGraph?.title || seoTitle,
      description: post.seo?.openGraph?.description || seoDescription,
      url: canonical,
      siteName: 'Kritika Ladies Beauty Parlour',
      locale: 'hi_IN',
      type: 'article',
      publishedTime: post.publishedAt,
      modifiedTime: post.publishedAt,
      authors: [authorName],
      section: categoryName,
      tags: post.tags,
      images: [
        {
          url: image,
          width: 1200,
          height: 630,
          alt: post.title,
        },
      ],
    },

    twitter: {
      card: 'summary_large_image',
      title: post.seo?.twitter?.title || seoTitle,
      description: post.seo?.twitter?.description || seoDescription,
      images: [image],
    },

    metadataBase: new URL(SITE_URL),
  };
}

/* ------------------------------------------------------------------ */
/* JSON-LD                                                             */
/* ------------------------------------------------------------------ */

function JsonLd({
  post,
}: {
  post: Awaited<ReturnType<typeof getPostBySlug>>;
}) {
  if (!post) return null;

  const authorName = extractAuthorField(
    post.author,
    'name',
    'Kritika Salon Team'
  );
  const authorId = extractAuthorId(post.author);
  const categoryName = extractCategoryField(
    post.category,
    'name',
    'Beauty'
  );

  const articleSchema = {
    '@context': 'https://schema.org',
    '@type': 'Article',
    headline: post.title,
    description: post.excerpt,
    image: [getAbsoluteImageUrl(post.coverImage)],
    author: {
      '@type': 'Person',
      name: authorName,
      url: `${SITE_URL}/blog/author/${authorId}`,
    },
    publisher: {
      '@type': 'Organization',
      name: 'Kritika Ladies Beauty Parlour',
      url: SITE_URL,
      logo: {
        '@type': 'ImageObject',
        url: `${SITE_URL}/assets/logo.png`,
      },
    },
    datePublished: post.publishedAt,
    dateModified: post.publishedAt,
    mainEntityOfPage: {
      '@type': 'WebPage',
      '@id': getCanonicalUrl(post.slug),
    },
    articleSection: categoryName,
    keywords: post.tags.join(', '),
  };

  const faqSchema =
    post.faq.length > 0
      ? {
          '@context': 'https://schema.org',
          '@type': 'FAQPage',
          mainEntity: post.faq.map((faq) => ({
            '@type': 'Question',
            name: faq.question,
            acceptedAnswer: {
              '@type': 'Answer',
              text: faq.answer,
            },
          })),
        }
      : null;

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(articleSchema) }}
      />
      {faqSchema && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(faqSchema) }}
        />
      )}
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Page                                                                */
/* ------------------------------------------------------------------ */

export default async function BlogPostPage({ params }: PageProps) {
  const { slug } = await params;

  // Fetch the post and its live like count in parallel.
  const [post, liveLikeCount] = await Promise.all([
    getPostBySlug(slug),
    getPostLikeCount(slug),
  ]);

  if (!post) {
    permanentRedirect('/');
  }

  const authorId = extractAuthorId(post.author);
  const authorName = extractAuthorField(
    post.author,
    'name',
    'Kritika Salon Team'
  );
  const authorAvatar = extractAuthorField(
    post.author,
    'avatar',
    '/images/default-avatar.jpg'
  );
  const authorBio = extractAuthorField(post.author, 'bio', '');

  const categoryId = extractCategoryId(post.category);
  const categoryName = extractCategoryField(
    post.category,
    'name',
    'Beauty'
  );
  const categoryColor = extractCategoryField(
    post.category,
    'color',
    'pink'
  );
  const categoryIcon = extractCategoryField(post.category, 'icon', '');

  return (
    <>
      <JsonLd post={post} />

      <div className="min-h-screen bg-gradient-to-br from-pink-50 via-purple-50 to-blue-50">
        <div className="container mx-auto max-w-7xl px-4 py-8">

          {/* Breadcrumb */}
          <nav
            aria-label="Breadcrumb"
            className="mb-6 text-sm text-gray-600"
          >
            <ol className="flex flex-wrap items-center gap-2">
              <li>
                <Link href="/" className="hover:text-pink-600">
                  Home
                </Link>
              </li>
              <li aria-hidden="true">/</li>
              <li>
                <Link href="/blog" className="hover:text-pink-600">
                  Blog
                </Link>
              </li>
              <li aria-hidden="true">/</li>
              <li
                className="line-clamp-1 text-gray-900"
                aria-current="page"
              >
                {post.title}
              </li>
            </ol>
          </nav>

          <BlogPostClient
            post={{
              slug: post.slug,
              title: post.title,
              excerpt: post.excerpt,
              coverImage: post.coverImage,

              category: {
                id: categoryId,
                name: categoryName,
                color: categoryColor,
                icon: categoryIcon || undefined,
              },

              author: {
                id: authorId,
                name: authorName,
                avatar: authorAvatar,
                bio: authorBio,
              },

              tags: post.tags,
              contentHtml: post.contentHtml,
              readTime: post.readTime,
              views: post.views,
              // Live aggregate from content_engagement_counts, not blogData.json.
              likes: liveLikeCount,
              publishedAt: post.publishedAt,
              featured: post.featured,
              internalLinks: post.internalLinks,
              faq: post.faq,
            }}
          />
        </div>
      </div>
    </>
  );
}