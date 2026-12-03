import type { Metadata } from 'next';
import BookingFlow from '../../components/booking/BookingFlow';
import { SITE_URL } from '@/lib/site';

export const metadata: Metadata = {
  title: 'Book Appointment | Kritika Ladies Beauty Parlour, Patna',
  description: 'Choose your service, date and time and confirm your Kritika Ladies Beauty Parlour appointment on Bhootnath Road, Patna.',
  alternates: { canonical: `${SITE_URL}/booking` },
};

export default function BookingPage() {
  return <BookingFlow />;
}
