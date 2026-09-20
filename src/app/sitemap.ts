import type { MetadataRoute } from 'next';
import { createStaticClient } from '@/lib/supabase/static-client';
import { SITE_URL } from '@/lib/site';
import { getAllRawPosts } from '@/lib/blog';

function slugifyCategory(category?: string | null): string {
  return (category || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const now = new Date();
  const supabase = createStaticClient();

  const staticPages: MetadataRoute.Sitemap = [
    ['/', 'daily', 1.0],
    ['/trending', 'daily', 0.9],
    ['/blog', 'daily', 0.9],
    ['/nails', 'weekly', 0.9],
    ['/makeup', 'weekly', 0.9],
    ['/skin', 'weekly', 0.9],
    ['/hair', 'weekly', 0.9],
    ['/combo', 'weekly', 0.9],
    ['/bridal', 'weekly', 0.9],
    ['/booking', 'monthly', 0.8],
    ['/about', 'monthly', 0.7],
    ['/contact', 'monthly', 0.7],
    ['/gallery', 'weekly', 0.7],
  ].map(([path, changeFrequency, priority]) => ({
    url: `${SITE_URL}${path}`,
    lastModified: now,
    changeFrequency: changeFrequency as MetadataRoute.Sitemap[number]['changeFrequency'],
    priority: priority as number,
  }));

  let locationServicePages: MetadataRoute.Sitemap = [];
  try {
    const { data } = await supabase
      .from('service_location_pages')
      .select('canonical_url, updated_at')
      .eq('is_active', true);

    locationServicePages = (data || [])
      .filter((p) => p.canonical_url)
      .map((p) => ({
        url: p.canonical_url!.startsWith('http')
          ? p.canonical_url!
          : `${SITE_URL}${p.canonical_url!.startsWith('/') ? '' : '/'}${p.canonical_url}`,
        lastModified: p.updated_at ? new Date(p.updated_at) : now,
        changeFrequency: 'weekly' as const,
        priority: 0.85,
      }));
  } catch (error) {
    console.error('Sitemap: service_location_pages fetch failed:', error);
  }

  let categoryServicePages: MetadataRoute.Sitemap = [];
  try {
    const { data } = await supabase
      .from('services')
      .select('slug, category, updated_at')
      .eq('is_active', true);

    categoryServicePages = (data || [])
      .filter((s) => s.category && s.slug)
      .map((s) => ({
        url: `${SITE_URL}/${slugifyCategory(s.category)}/${s.slug}`,
        lastModified: s.updated_at ? new Date(s.updated_at) : now,
        changeFrequency: 'weekly' as const,
        priority: 0.8,
      }));
  } catch (error) {
    console.error('Sitemap: services fetch failed:', error);
  }

  // Public blog source of truth is local JSON + Markdown, not the legacy CMS tables.
  let blogPages: MetadataRoute.Sitemap = [];
  try {
    const posts = await getAllRawPosts();
    blogPages = posts.map((post) => ({
      url: `${SITE_URL}/blog/${post.slug}`,
      lastModified: new Date(post.metadata.date),
      changeFrequency: 'weekly' as const,
      priority: 0.8,
    }));
  } catch (error) {
    console.error('Sitemap: local blog source failed:', error);
  }

  const unique = new Map<string, MetadataRoute.Sitemap[number]>();
  for (const item of [...staticPages, ...locationServicePages, ...categoryServicePages, ...blogPages]) {
    unique.set(item.url, item);
  }

  return [...unique.values()];
}
