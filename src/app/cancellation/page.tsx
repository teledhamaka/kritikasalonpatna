import { SITE_URL } from '@/lib/site';
import MarkdownPage from '../../components/MarkdownPage';

export const metadata = {
  title: 'Cancellation & Refund Policy | Kritika Ladies Beauty Parlour',
  alternates: { canonical: `${SITE_URL}/cancellation` },
  description: 'Learn about our cancellation and refund policy for appointments and services.',
};

export default function CancellationPage() {
  return (
    <MarkdownPage
      title="Cancellation & Refund Policy"
      markdownFile="cancellation-policy.md"
      lastUpdated="October 20, 2025"
    />
  );
}
