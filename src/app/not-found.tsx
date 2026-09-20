// Global fallback for every unknown URL and every notFound() thrown by a page.
//
// IMPORTANT: this is a server-side redirect.  The old implementation rendered
// a client component and called router.replace('/'), which left the original
// request with HTTP 404.  The business requirement is that arbitrary unknown
// browser URLs (for example /admin, /blast, /sex, /anything) land on the
// homepage without exposing a 404 page.
import { redirect } from 'next/navigation';

export default function NotFound() {
  redirect('/');
}
