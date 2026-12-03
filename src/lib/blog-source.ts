// src/lib/blog-source.ts
//
// ONE answer to "which blog posts exist?" for every API route.
//
// The public blog is file-based (src/app/blog/blogData.json + src/content/posts/*.md, loaded by
// lib/blog.ts). Likes, comments, bookmarks, views, search and the RSS feed used to look posts up
// only in the Supabase `blog_posts` table, so for every real post they answered "Post not found".
// Now: a post exists if it is in blogData.json OR is a published row in `blog_posts`
// (the admin Create/Edit forms still write there). The file-based post wins on a slug clash.
import 'server-only';
import { getAllPosts } from '@/lib/blog';
import { createServerClient } from '@/lib/supabase/server';
import { isValidSlug } from '@/lib/api-helpers';

export interface PostSummary {
  slug: string;
  title: string;
  excerpt: string;
  coverImage: string;
  category: { id: string; name: string; color: string };
  author: string;
  tags: string[];
  readTime: number;
  publishedAt: string;
  featured: boolean;
  source: 'file' | 'db';
}

// Tailwind colour names used in blogData.json -> hex the search UI paints with.
const COLOR_HEX: Record<string, string> = {
  pink: '#ec4899', purple: '#8b5cf6', blue: '#3b82f6', rose: '#f43f5e',
  red: '#ef4444', teal: '#14b8a6', indigo: '#6366f1', green: '#22c55e', orange: '#f97316',
};
const toHex = (color?: string) => (color && color.startsWith('#') ? color : COLOR_HEX[color ?? ''] ?? '#ec4899');

const CACHE_MS = 5 * 60_000;
let fileCache: { at: number; posts: PostSummary[] } | null = null;

export async function getFilePosts(): Promise<PostSummary[]> {
  if (fileCache && Date.now() - fileCache.at < CACHE_MS) return fileCache.posts;
  try {
    const posts = (await getAllPosts()).map<PostSummary>(post => ({
      slug: post.slug,
      title: post.title,
      excerpt: post.excerpt,
      coverImage: post.coverImage,
      category: { id: post.category?.id ?? '', name: post.category?.name ?? 'Blog', color: toHex(post.category?.color) },
      author: post.author?.name ?? '',
      tags: post.tags ?? [],
      readTime: post.readTime,
      publishedAt: post.publishedAt,
      featured: post.featured,
      source: 'file',
    }));
    posts.sort((a, b) => +new Date(b.publishedAt) - +new Date(a.publishedAt));
    fileCache = { at: Date.now(), posts };
    return posts;
  } catch (error) {
    console.error('[blog-source] could not load file-based posts:', error);
    return fileCache?.posts ?? [];
  }
}

export async function isPublishedPost(slug: unknown): Promise<boolean> {
  if (!isValidSlug(slug)) return false;
  if ((await getFilePosts()).some(post => post.slug === slug)) return true;
  try {
    const supabase = await createServerClient();
    const { data } = await supabase
      .from('blog_posts')
      .select('id')
      .eq('slug', slug)
      .eq('status', 'published')
      .maybeSingle();
    return Boolean(data);
  } catch {
    return false;
  }
}

interface DbPostRow {
  slug: string; title: string; excerpt: string | null; cover_image: string | null; tags: string[] | null;
  read_time: number | null; published_at: string | null; featured: boolean | null;
  category: { name?: string; color?: string; slug?: string } | { name?: string; color?: string; slug?: string }[] | null;
  author: { name?: string } | { name?: string }[] | null;
}
const one = <T,>(value: T | T[] | null): T | null => (Array.isArray(value) ? value[0] ?? null : value);

async function getDbPosts(filter?: string, limit = 50): Promise<PostSummary[]> {
  try {
    const supabase = await createServerClient();
    let query = supabase
      .from('blog_posts')
      .select('slug, title, excerpt, cover_image, tags, read_time, published_at, featured, category:categories(name, slug, color), author:authors(name)')
      .eq('status', 'published')
      .order('published_at', { ascending: false })
      .limit(limit);
    if (filter) query = query.or(`title.ilike.%${filter}%,excerpt.ilike.%${filter}%`);
    const { data, error } = await query;
    if (error || !data) return [];
    return (data as unknown as DbPostRow[]).map<PostSummary>(row => {
      const category = one(row.category);
      return {
        slug: row.slug,
        title: row.title,
        excerpt: row.excerpt ?? '',
        coverImage: row.cover_image ?? '',
        category: { id: category?.slug ?? '', name: category?.name ?? 'Blog', color: toHex(category?.color) },
        author: one(row.author)?.name ?? '',
        tags: row.tags ?? [],
        readTime: row.read_time ?? 5,
        publishedAt: row.published_at ?? new Date(0).toISOString(),
        featured: Boolean(row.featured),
        source: 'db',
      };
    });
  } catch {
    return [];
  }
}

/** Every published post, newest first, de-duplicated by slug (file-based wins). */
export async function listPublishedPosts(): Promise<PostSummary[]> {
  const [files, db] = await Promise.all([getFilePosts(), getDbPosts()]);
  const seen = new Set(files.map(post => post.slug));
  return [...files, ...db.filter(post => !seen.has(post.slug))].sort(
    (a, b) => +new Date(b.publishedAt) - +new Date(a.publishedAt),
  );
}

const slugish = (value: string) => value.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

/** Title / excerpt / tag search that also works for Hindi and partial words. */
export async function searchPosts(
  rawQuery: string,
  options: { categories?: string[]; limit?: number } = {},
): Promise<PostSummary[]> {
  const q = rawQuery.trim().toLowerCase();
  if (q.length < 2) return [];
  const limit = options.limit ?? 10;
  const wanted = (options.categories ?? []).map(slugish).filter(Boolean);

  const [files, db] = await Promise.all([getFilePosts(), getDbPosts(q.replace(/[%_,()*\\"']/g, ' ').trim(), 20)]);
  const seen = new Set<string>();
  const matches: PostSummary[] = [];

  for (const post of [...files, ...db]) {
    if (seen.has(post.slug)) continue;
    const haystack = `${post.title} ${post.excerpt} ${post.tags.join(' ')}`.toLowerCase();
    if (post.source === 'file' && !haystack.includes(q)) continue;
    if (wanted.length && ![slugish(post.category.id), slugish(post.category.name)].some(c => wanted.includes(c))) continue;
    seen.add(post.slug);
    matches.push(post);
  }
  return matches.sort((a, b) => +new Date(b.publishedAt) - +new Date(a.publishedAt)).slice(0, limit);
}
