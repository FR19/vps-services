import type { Metadata } from 'next';
import { Archivo } from 'next/font/google';
import './globals.css';
import Navbar from '@/components/navbar';
import Footer from '@/components/footer';

// Variable font with the width axis: wide cut for headings, normal for body.
const archivo = Archivo({
  subsets: ['latin'],
  axes: ['wdth'],
  variable: '--font-archivo',
  display: 'swap',
});

export const metadata: Metadata = {
  metadataBase: new URL(process.env.SITE_URL ?? 'https://tukangketik.net'),
  title: {
    default: 'Fakhrur Razi',
    template: '%s | Fakhrur Razi',
  },
  description: 'Fakhrur Razi: Lead Security Engineer, pentester and CTF player from Indonesia.',
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={archivo.variable} suppressHydrationWarning>
      <body>
        {/* Enables scroll-reveal styles only when JS runs, so content is never hidden without it.
            Also decides before first paint whether the home page intro is skipped (already seen
            this session, or reduced motion), so its panel never flashes. */}
        <script
          dangerouslySetInnerHTML={{
            __html:
              "var d=document.documentElement;d.classList.add('js');try{if(sessionStorage.getItem('pf-intro-seen')||matchMedia('(prefers-reduced-motion: reduce)').matches)d.classList.add('pf-intro-seen')}catch(e){}",
          }}
        />
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded focus:bg-signal focus:px-3 focus:py-2 focus:text-bg"
        >
          Skip to content
        </a>
        <Navbar />
        <main id="main">{children}</main>
        <Footer />
      </body>
    </html>
  );
}
