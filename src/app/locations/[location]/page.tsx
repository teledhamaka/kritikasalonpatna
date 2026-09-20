import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { LOCAL_HUBS, LOCAL_SERVICE_PAGES, getLocalHub } from '@/lib/seo/local-pages';
import { absoluteUrl, BUSINESS } from '@/lib/site';

export const revalidate = 3600;

export function generateStaticParams() { return LOCAL_HUBS.map(x => ({ location: x.slug })); }

export async function generateMetadata({ params }: { params: Promise<{ location: string }> }): Promise<Metadata> {
  const { location } = await params;
  const hub = getLocalHub(location);
  if (!hub) return {};
  return { title: `Beauty Parlour near ${hub.name}, Patna | ${BUSINESS.name}`, description: hub.intro, alternates: { canonical: absoluteUrl(`/locations/${hub.slug}`) }, robots: { index: true, follow: true } };
}

export default async function LocalHubPage({ params }: { params: Promise<{ location: string }> }) {
  const { location } = await params;
  const hub = getLocalHub(location);
  if (!hub) notFound();
  const pages = LOCAL_SERVICE_PAGES.filter(x => x.area === hub.slug);
  const schema = { '@context': 'https://schema.org', '@type': 'WebPage', name: `Beauty Parlour near ${hub.name}, Patna`, url: absoluteUrl(`/locations/${hub.slug}`), about: { '@type': 'BeautySalon', name: BUSINESS.name, address: { '@type': 'PostalAddress', streetAddress: BUSINESS.address.streetAddress, addressLocality: BUSINESS.address.city, addressRegion: BUSINESS.address.state, postalCode: BUSINESS.address.postalCode, addressCountry: BUSINESS.address.country } } };
  return <main className="mx-auto max-w-6xl px-4 py-8">
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(schema) }} />
    <nav aria-label="Breadcrumb" className="mb-5 text-sm text-gray-500"><Link href="/">Home</Link> <span aria-hidden>›</span> <span>{hub.name}</span></nav>
    <h1 className="text-3xl font-bold">Beauty Parlour near {hub.name}, Patna</h1>
    <p className="mt-3 max-w-3xl text-gray-700">{hub.intro}</p>
    <p className="mt-3 text-sm text-gray-600">Nearby: {hub.landmarks.join(' · ')}</p>
    <h2 className="mt-8 text-xl font-semibold">Services</h2>
    <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {pages.map(page => <Link key={page.service} href={`/locations/${page.area}/${page.service}`} className="rounded-xl border p-4 hover:shadow-sm">{page.title.replace(` | ${BUSINESS.name}`, '')}</Link>)}
    </div>
  </main>;
}
