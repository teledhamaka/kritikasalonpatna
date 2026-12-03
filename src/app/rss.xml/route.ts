// src/app/rss.xml/route.ts - RSS feed of the posts the public blog really serves
// (blogData.json + published `blog_posts`, via lib/blog-source.ts), on the www canonical domain.
// Replaces two diverging copies (login zip / service zip) that listed only the Supabase table.
import { BUSINESS, SITE_URL } from '@/lib/site';
import { listPublishedPosts } from '@/lib/blog-source';

export const revalidate = 3600;

const xml = (value: unknown) =>
  String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
const cdata = (value: unknown) => `<![CDATA[${String(value ?? '').replace(/\]\]>/g, ']]]]><![CDATA[>')}]]>`;

export async function GET() {
  let posts: Awaited<ReturnType<typeof listPublishedPosts>> = [];
  try {
    posts = (await listPublishedPosts()).slice(0, 50);
  } catch (error) {
    console.error('RSS feed failed:', error);
    return new Response('Feed temporarily unavailable', { status: 503, headers: { 'Cache-Control': 'no-store' } });
  }

  const valid = (date: string) => (Number.isNaN(+new Date(date)) ? new Date() : new Date(date));
  const lastBuild = posts[0] ? valid(posts[0].publishedAt) : new Date();

  const items = posts
    .map(post => {
      const url = `${SITE_URL}/blog/${post.slug}`;
      return `
    <item>
      <title>${cdata(post.title)}</title>
      <link>${url}</link>
      <guid isPermaLink="true">${url}</guid>
      <description>${cdata(post.excerpt)}</description>
      <pubDate>${valid(post.publishedAt).toUTCString()}</pubDate>
      ${post.category.name ? `<category>${xml(post.category.name)}</category>` : ''}
      ${post.author ? `<dc:creator>${cdata(post.author)}</dc:creator>` : ''}
    </item>`;
    })
    .join('');

  const feed = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom" xmlns:dc="http://purl.org/dc/elements/1.1/">
  <channel>
    <title>${xml(BUSINESS.name)} Blog</title>
    <link>${SITE_URL}/blog</link>
    <description>${xml(BUSINESS.description)}</description>
    <language>en-IN</language>
    <lastBuildDate>${lastBuild.toUTCString()}</lastBuildDate>
    <atom:link href="${SITE_URL}/rss.xml" rel="self" type="application/rss+xml" />${items}
  </channel>
</rss>`;

  return new Response(feed, {
    headers: {
      'Content-Type': 'application/rss+xml; charset=utf-8',
      'Cache-Control': 'public, s-maxage=3600, stale-while-revalidate=86400',
    },
  });
}
