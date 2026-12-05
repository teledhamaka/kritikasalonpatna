import type { Metadata } from 'next';
import Link from 'next/link';

import {
  SITE_URL,
  BUSINESS,
  BUSINESS_NAME,
  DISPLAY_ADDRESS,
  DISPLAY_PHONE,
  WHATSAPP_URL,
  GOOGLE_MAPS_URL,
  absoluteUrl,
  WEEKDAY_HOURS_TEXT,
  WEEKEND_HOURS_TEXT,
} from '@/lib/site';

const PAGE_TITLE = `Contact ${BUSINESS_NAME} | Bhootnath Road, Patna`;

const PAGE_DESCRIPTION =
  `Contact ${BUSINESS_NAME}, a ladies beauty parlour on Bhootnath Road, Patna. ` +
  `Get directions, call, WhatsApp or book hair, nails, skin, makeup and bridal services.`;

export const metadata: Metadata = {
  title: PAGE_TITLE,
  description: PAGE_DESCRIPTION,
  alternates: {
    canonical: `${SITE_URL}/contact`,
  },
  openGraph: {
    title: PAGE_TITLE,
    description: PAGE_DESCRIPTION,
    url: `${SITE_URL}/contact`,
    siteName: BUSINESS_NAME,
    locale: 'en_IN',
    type: 'website',
    images: [
      {
        url: absoluteUrl('/images/salon-exterior.jpg'),
        width: 1200,
        height: 630,
        alt: `${BUSINESS_NAME} Patna`,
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

const contactSchema = {
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'ContactPage',
      '@id': `${SITE_URL}/contact#webpage`,
      url: `${SITE_URL}/contact`,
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
      name: BUSINESS_NAME,
      url: SITE_URL,
      telephone: BUSINESS.contact.phone,
      email: BUSINESS.contact.email,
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
      openingHoursSpecification: [
        {
          '@type': 'OpeningHoursSpecification',
          dayOfWeek: [
            'Monday',
            'Tuesday',
            'Wednesday',
            'Thursday',
            'Friday',
          ],
          opens: BUSINESS.hours.weekdays.opens,
          closes: BUSINESS.hours.weekdays.closes,
        },
        {
          '@type': 'OpeningHoursSpecification',
          dayOfWeek: ['Saturday', 'Sunday'],
          opens: BUSINESS.hours.weekends.opens,
          closes: BUSINESS.hours.weekends.closes,
        },
      ],
      sameAs: [
        BUSINESS.social.instagram,
        BUSINESS.social.facebook,
        BUSINESS.social.youtube,
      ],
    },
  ],
};

export default function ContactPage() {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(contactSchema),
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
              Contact
            </li>
          </ol>
        </nav>

        {/* Header */}
        <section className="mx-auto max-w-6xl px-4 pb-10 pt-10 sm:pt-14">
          <p className="mb-3 text-sm font-semibold uppercase tracking-[0.16em] text-pink-600">
            Get in touch
          </p>

          <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
            Contact {BUSINESS_NAME} in Patna
          </h1>

          <p className="mt-4 max-w-3xl text-base leading-7 text-gray-600 sm:text-lg">
            Call, WhatsApp or visit us for beauty-service enquiries and
            appointments. We are located on Bhootnath Road in BH Colony,
            close to Bhootnath Metro Station.
          </p>
        </section>

        <section className="mx-auto max-w-6xl px-4 pb-16">
          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {/* Address */}
            <div className="rounded-2xl border border-gray-100 bg-white p-6 shadow-sm">
              <div className="text-2xl" aria-hidden="true">
                📍
              </div>

              <h2 className="mt-4 text-xl font-bold">Visit us</h2>

              <p className="mt-3 leading-7 text-gray-600">
                {DISPLAY_ADDRESS}
              </p>

              <p className="mt-2 text-sm leading-6 text-gray-500">
                Near Bhootnath Metro Station, Patna
              </p>

              <a
                href={GOOGLE_MAPS_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-5 inline-flex font-semibold text-pink-700 hover:underline"
              >
                Get directions →
              </a>
            </div>

            {/* Phone */}
            <div className="rounded-2xl border border-gray-100 bg-white p-6 shadow-sm">
              <div className="text-2xl" aria-hidden="true">
                📞
              </div>

              <h2 className="mt-4 text-xl font-bold">Call us</h2>

              <p className="mt-3 leading-7 text-gray-600">
                Speak with the salon for service enquiries, availability and
                appointment-related questions.
              </p>

              <a
                href="tel:+919650461390"
                className="mt-5 inline-flex font-semibold text-pink-700 hover:underline"
              >
                {DISPLAY_PHONE}
              </a>
            </div>

            {/* WhatsApp */}
            <div className="rounded-2xl border border-gray-100 bg-white p-6 shadow-sm">
              <div className="text-2xl" aria-hidden="true">
                💬
              </div>

              <h2 className="mt-4 text-xl font-bold">WhatsApp</h2>

              <p className="mt-3 leading-7 text-gray-600">
                Send us a message about the service you are interested in or
                ask about an appointment.
              </p>

              <a
                href={`${WHATSAPP_URL}?text=${encodeURIComponent(
                  'Hi Kritika Ladies Beauty Parlour, I would like to enquire about a service.'
                )}`}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-5 inline-flex font-semibold text-pink-700 hover:underline"
              >
                Message on WhatsApp →
              </a>
            </div>
          </div>

          {/* Hours + Booking */}
          <div className="mt-8 grid gap-8 lg:grid-cols-[0.8fr_1.2fr]">
            <section className="rounded-2xl border border-pink-100 bg-pink-50/60 p-6">
              <h2 className="text-xl font-bold">Opening hours</h2>

              <dl className="mt-5 space-y-4 text-sm">
                <div className="flex justify-between gap-4 border-b border-pink-100 pb-3">
                  <dt className="font-medium">Monday–Friday</dt>
                  <dd className="text-gray-600">{WEEKDAY_HOURS_TEXT}</dd>
                </div>

                <div className="flex justify-between gap-4">
                  <dt className="font-medium">Saturday–Sunday</dt>
                  <dd className="text-gray-600">{WEEKEND_HOURS_TEXT}</dd>
                </div>
              </dl>
            </section>

            <section className="rounded-2xl border border-gray-100 p-6">
              <h2 className="text-xl font-bold">
                Looking for a particular beauty service?
              </h2>

              <p className="mt-3 leading-7 text-gray-600">
                Explore our service categories before booking. You can browse
                hair, nail, skin, makeup and bridal options and then choose
                the service that matches your requirement.
              </p>

              <div className="mt-5 flex flex-wrap gap-3">
                <Link
                  href="/hair"
                  className="rounded-full bg-pink-50 px-4 py-2 text-sm font-medium text-pink-700 hover:bg-pink-100"
                >
                  Hair
                </Link>

                <Link
                  href="/nails"
                  className="rounded-full bg-pink-50 px-4 py-2 text-sm font-medium text-pink-700 hover:bg-pink-100"
                >
                  Nails
                </Link>

                <Link
                  href="/skin"
                  className="rounded-full bg-pink-50 px-4 py-2 text-sm font-medium text-pink-700 hover:bg-pink-100"
                >
                  Skin
                </Link>

                <Link
                  href="/makeup"
                  className="rounded-full bg-pink-50 px-4 py-2 text-sm font-medium text-pink-700 hover:bg-pink-100"
                >
                  Makeup
                </Link>

                <Link
                  href="/bridal"
                  className="rounded-full bg-pink-50 px-4 py-2 text-sm font-medium text-pink-700 hover:bg-pink-100"
                >
                  Bridal
                </Link>
              </div>

              <Link
                href="/booking"
                className="mt-6 inline-flex rounded-xl bg-pink-600 px-6 py-3 font-semibold text-white hover:bg-pink-700"
              >
                Book an Appointment
              </Link>
            </section>
          </div>

          {/* Local SEO section */}
          <section className="mt-12">
            <h2 className="text-2xl font-bold">
              Find us from nearby Patna areas
            </h2>

            <p className="mt-3 max-w-3xl leading-7 text-gray-600">
              {BUSINESS_NAME} is on Bhootnath Road in BH Colony, making the
              salon accessible from Bhootnath, Kankarbagh, Khemnichak,
              Kumhrar, Bahadurpur and Bhagwat Nagar.
            </p>
          </section>
        </section>
      </main>
    </>
  );
}