import { redirect } from 'next/navigation';

// The CV is the landing page until a dedicated home page exists.
export default function Home() {
  redirect('/cv');
}
