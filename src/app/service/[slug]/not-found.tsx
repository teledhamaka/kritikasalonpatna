// Unknown /service/* URLs use the same server-side homepage redirect as the
// global not-found handler.
import { redirect } from 'next/navigation';

export default function ServiceNotFound() {
  redirect('/');
}
