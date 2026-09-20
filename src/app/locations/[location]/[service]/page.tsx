import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getLocalHub, getLocalService, LOCAL_SERVICE_PAGES } from '@/lib/seo/local-pages';
import { absoluteUrl, BUSINESS } from '@/lib/site';

export const revalidate = 3600;
export function generateStaticParams() { return LOCAL_SERVICE_PAGES.map(x => ({ location: x.area, service: x.service })); }
export async function generateMetadata({ params }: { params: Promise<{ location: string; service: string }> }): Promise<Metadata> {
  const { location, service } = await params; const page = getLocalService(location, service); if (!page) return {};
  return { title: page.title, description: page.description, alternates: { canonical: absoluteUrl(`/locations/${location}/${service}`) }, robots: { index: true, follow: true } };
}
export default async function LocalServicePage({ params }: { params: Promise<{ location: string; service: string }> }) {
  const { location, service } = await params; const hub = getLocalHub(location); const page = getLocalService(location, service); if (!hub || !page) notFound();
  const schema = { '@context': 'https://schema.org', '@type': 'Service', name: page.title.split(' | ')[0], provider: { '@type': 'BeautySalon', name: BUSINESS.name, url: absoluteUrl('/') }, areaServed: { '@type': 'Place', name: `${hub.name}, Patna` }, url: absoluteUrl(`/locations/${location}/${service}`) };
  return <main className="mx-auto max-w-4xl px-4 py-8"><script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(schema) }} /><nav aria-label="Breadcrumb" className="mb-5 text-sm text-gray-500"><Link href="/">Home</Link> › <Link href={`/locations/${location}`}>{hub.name}</Link> › <span>{page.title.split(' | ')[0]}</span></nav><h1 className="text-3xl font-bold">{page.title.split(' | ')[0]}</h1><p className="mt-4 text-gray-700">{page.description}</p><div className="mt-6 flex flex-wrap gap-3"><Link href="/booking" className="rounded-full bg-pink-600 px-5 py-3 font-medium text-white">Book online</Link><Link href={`/${service.includes('nail') ? 'nails' : service.includes('hair') || ['keratin','haircut'].includes(service) ? 'hair' : service.includes('makeup') || ['party-makeup','airbrush-makeup','hd-makeup','eye-makeup','makeup'].includes(service) ? 'makeup' : 'skin'}`} className="rounded-full border px-5 py-3">View main service page</Link></div></main>;
}
