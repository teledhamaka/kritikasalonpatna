import type { Metadata } from 'next';
import Link from 'next/link';

import {
  SITE_URL,
  BUSINESS,
  BUSINESS_NAME,
  DISPLAY_ADDRESS,
  DISPLAY_PHONE,
  WHATSAPP_URL,
  absoluteUrl,
} from '@/lib/site';

const PAGE_TITLE = `About ${BUSINESS_NAME} | Ladies Beauty Parlour in Patna`;

const PAGE_DESCRIPTION =
  `${BUSINESS_NAME} is a ladies beauty parlour in Bhootnath Road, Patna, offering ` +
  `hair, nail, skin, makeup and bridal beauty services with a focus on personalised looks and beauty care.`;

export const metadata: Metadata = {
  title: PAGE_TITLE,
  description: PAGE_DESCRIPTION,
  alternates: {
    canonical: `${SITE_URL}/about`,
  },
  openGraph: {
    title: PAGE_TITLE,
    description: PAGE_DESCRIPTION,
    url: `${SITE_URL}/about`,
    siteName: BUSINESS_NAME,
    locale: 'en_IN',
    type: 'website',
    images: [
      {
        url: absoluteUrl('/images/salon-exterior.jpg'),
        width: 1200,
        height: 630,
        alt: `${BUSINESS_NAME} in Patna`,
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: PAGE_TITLE,
    description: PAGE_DESCRIPTION,
    images: [absoluteUrl('/images/twitter-card.jpg')],
  },
  robots: {
    index: true,
    follow: true,
  },
};

const aboutSchema = {
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'AboutPage',
      '@id': `${SITE_URL}/about#webpage`,
      url: `${SITE_URL}/about`,
      name: PAGE_TITLE,
      description: PAGE_DESCRIPTION,
      isPartOf: {
        '@id': `${SITE_URL}/#website`,
      },
      about: {
        '@id': `${SITE_URL}/#organization`,
      },
    },
    {
      '@type': 'BeautySalon',
      '@id': `${SITE_URL}/#organization`,
      name: BUSINESS.name,
      legalName: BUSINESS.legalName,
      description: BUSINESS.description,
      url: SITE_URL,
      telephone: BUSINESS.contact.phone,
      email: BUSINESS.contact.email,
      priceRange: '₹₹-₹₹₹',
      address: {
        '@type': 'PostalAddress',
        streetAddress: BUSINESS.address.streetAddress,
        addressLocality: BUSINESS.address.city,
        addressRegion: BUSINESS.address.state,
        postalCode: BUSINESS.address.postalCode,
        addressCountry: BUSINESS.address.country,
      },
      geo: {
        '@type': 'GeoCoordinates',
        latitude: BUSINESS.geo.latitude,
        longitude: BUSINESS.geo.longitude,
      },
      sameAs: [
        BUSINESS.social.instagram,
        BUSINESS.social.facebook,
        BUSINESS.social.youtube,
      ],
    },
  ],
};

export default function AboutPage() {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(aboutSchema),
        }}
      />

      <main className="min-h-screen bg-white text-gray-900">
        {/* Breadcrumb */}
        <nav
          aria-label="Breadcrumb"
          className="mx-auto max-w-6xl px-4 pt-6 text-sm text-gray-500"
        >
          <ol className="flex flex-wrap items-center gap-2">
            <li>
              <Link href="/" className="hover:text-pink-600">
                Home
              </Link>
            </li>
            <li aria-hidden="true">/</li>
            <li aria-current="page" className="text-gray-700">
              About
            </li>
          </ol>
        </nav>

        {/* Hero */}
        <section className="mx-auto max-w-6xl px-4 pb-12 pt-10 sm:pt-14">
          <div className="max-w-3xl">
            <p className="mb-3 text-sm font-semibold uppercase tracking-[0.16em] text-pink-600">
              About Kritika
            </p>

            <h1 className="text-3xl font-bold tracking-tight sm:text-4xl lg:text-5xl">
              A ladies beauty parlour in Bhootnath Road, Patna
            </h1>

            <p className="mt-5 text-base leading-7 text-gray-600 sm:text-lg">
              {BUSINESS_NAME} brings together hair, nails, skin care, makeup
              and bridal beauty services in one women-focused salon near
              Bhootnath Metro, Patna.
            </p>
          </div>
        </section>

        {/* Main content */}
        <section className="mx-auto max-w-6xl px-4 pb-14">
          <div className="grid gap-8 lg:grid-cols-[1.4fr_0.8fr]">
            <article className="space-y-6">
              <div>
                <h2 className="text-2xl font-bold">
                  Beauty services designed around your occasion
                </h2>

                <p className="mt-3 leading-7 text-gray-600">
                  From everyday grooming and hair styling to nail art,
                  facials, makeup and bridal looks, our services are organised
                  around different beauty needs and occasions. We aim to make
                  it easier to explore the right service, understand what is
                  included and choose an option that fits your plans and
                  budget.
                </p>
              </div>

              <div>
                <h2 className="text-2xl font-bold">
                  Lakmé Academy training
                </h2>

                <p className="mt-3 leading-7 text-gray-600">
                  Parvati, who manages the salon, has a BSc in Chemistry and a
                  B.Ed. in Science, along with professional cosmetology
                  training from Lakmé Academy in Delhi. She is a{' '}
                  <strong>Lakmé Academy certified MUA + Cosmetologist</strong>.
                </p>

                <p className="mt-3 leading-7 text-gray-600">
                  Makeup services use professional products and techniques
                  suited to the chosen look, including Kryolan products where
                  appropriate.
                </p>
              </div>

              <div>
                <h2 className="text-2xl font-bold">
                  Hair, nails, skin, makeup & bridal
                </h2>

                <p className="mt-3 leading-7 text-gray-600">
                  Our service collection covers multiple beauty categories,
                  including hair styling and care, nail art and manicure
                  services, facial and beauty-care options, party and occasion
                  makeup, and bridal packages.
                </p>

                <div className="mt-5 flex flex-wrap gap-3">
                  <Link
                    href="/hair"
                    className="rounded-full border border-pink-200 px-4 py-2 text-sm font-medium text-pink-700 transition hover:bg-pink-50"
                  >
                    Hair Services
                  </Link>

                  <Link
                    href="/nails"
                    className="rounded-full border border-pink-200 px-4 py-2 text-sm font-medium text-pink-700 transition hover:bg-pink-50"
                  >
                    Nail Services
                  </Link>

                  <Link
                    href="/skin"
                    className="rounded-full border border-pink-200 px-4 py-2 text-sm font-medium text-pink-700 transition hover:bg-pink-50"
                  >
                    Skin & Facial
                  </Link>

                  <Link
                    href="/makeup"
                    className="rounded-full border border-pink-200 px-4 py-2 text-sm font-medium text-pink-700 transition hover:bg-pink-50"
                  >
                    Makeup
                  </Link>

                  <Link
                    href="/bridal"
                    className="rounded-full border border-pink-200 px-4 py-2 text-sm font-medium text-pink-700 transition hover:bg-pink-50"
                  >
                    Bridal
                  </Link>
                </div>
              </div>

              <div>
                <h2 className="text-2xl font-bold">
                  Conveniently located near Bhootnath Metro
                </h2>

                <p className="mt-3 leading-7 text-gray-600">
                  The salon is located in BH Colony on Bhootnath Road, Patna
                  800026, close to Bhootnath Metro Station. The location also
                  makes it convenient for customers from nearby areas such as
                  Kankarbagh, Khemnichak, Kumhrar, Bahadurpur and Bhagwat Nagar.
                </p>
              </div>
            </article>

            {/* Contact card */}
            <aside className="h-fit rounded-2xl border border-pink-100 bg-pink-50/60 p-6">
              <h2 className="text-xl font-bold">
                Visit {BUSINESS_NAME}
              </h2>

              <div className="mt-5 space-y-4 text-sm">
                <div>
                  <p className="font-semibold text-gray-900">Address</p>
                  <p className="mt-1 leading-6 text-gray-600">
                    {DISPLAY_ADDRESS}
                  </p>
                </div>

                <div>
                  <p className="font-semibold text-gray-900">Phone</p>
                  <a
                    href="tel:+919650461390"
                    className="mt-1 inline-block text-pink-700 hover:underline"
                  >
                    {DISPLAY_PHONE}
                  </a>
                </div>

                <div>
                  <p className="font-semibold text-gray-900">
                    Opening Hours
                  </p>
                  <p className="mt-1 text-gray-600">
                    Monday–Friday: 9:00 AM–8:00 PM
                  </p>
                  <p className="text-gray-600">
                    Saturday–Sunday: 9:00 AM–9:00 PM
                  </p>
                </div>
              </div>

              <div className="mt-6 flex flex-col gap-3">
                <Link
                  href="/booking"
                  className="rounded-xl bg-pink-600 px-5 py-3 text-center text-sm font-semibold text-white transition hover:bg-pink-700"
                >
                  Book a Service
                </Link>

                <a
                  href={`${WHATSAPP_URL}?text=${encodeURIComponent(
                    'Hi Kritika Ladies Beauty Parlour, I would like to enquire about your beauty services.'
                  )}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="rounded-xl border border-pink-200 bg-white px-5 py-3 text-center text-sm font-semibold text-pink-700 transition hover:bg-pink-50"
                >
                  WhatsApp Us
                </a>
              </div>
            </aside>
          </div>
        </section>

        {/* CTA */}
        <section className="border-t border-pink-100 bg-pink-50/50">
          <div className="mx-auto max-w-6xl px-4 py-12 text-center">
            <h2 className="text-2xl font-bold sm:text-3xl">
              Find your next beauty service
            </h2>

            <p className="mx-auto mt-3 max-w-2xl leading-7 text-gray-600">
              Explore the services, compare available options and book your
              preferred beauty appointment in Patna.
            </p>

            <Link
              href="/booking"
              className="mt-6 inline-flex rounded-xl bg-pink-600 px-6 py-3 font-semibold text-white transition hover:bg-pink-700"
            >
              Explore & Book
            </Link>
          </div>
        </section>
      </main>
    </>
  );
}