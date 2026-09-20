import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Blog Admin',
  robots: {
    index: false,
    follow: false,
    googleBot: {
      index: false,
      follow: false,
    },
  },
};

export default function BlogAdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
