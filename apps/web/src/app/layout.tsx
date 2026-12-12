import type { Metadata } from 'next';
import { Cormorant_Garamond, Plus_Jakarta_Sans } from 'next/font/google';
import { BUSINESS_INFO } from '@top-one/shared';
import { AuthProvider } from '@/components/auth/AuthContext';
import { Footer } from '@/components/layout/Footer';
import { Navbar } from '@/components/layout/Navbar';
import './globals.css';

const cormorant = Cormorant_Garamond({
  subsets: ['latin'],
  weight: ['500', '600', '700'],
  variable: '--font-serif',
});

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-sans',
});

export const metadata: Metadata = {
  title: {
    default: `${BUSINESS_INFO.name} — ${BUSINESS_INFO.tagline}`,
    template: `%s | ${BUSINESS_INFO.name}`,
  },
  description: `Trusted residential, commercial, plot, and agricultural real estate advisory by ${BUSINESS_INFO.ownerName} at ${BUSINESS_INFO.officeAddress}.`,
  openGraph: {
    type: 'website',
    locale: 'en_IN',
    siteName: BUSINESS_INFO.name,
    title: `${BUSINESS_INFO.name} — ${BUSINESS_INFO.tagline}`,
    description: `Curated homes, commercial spaces, and land in Ambala and surrounding areas.`,
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${cormorant.variable} ${plusJakarta.variable}`}>
      <body className="flex min-h-screen flex-col bg-white font-sans text-brand-black antialiased">
        <AuthProvider>
          <Navbar />
          <main className="flex-1">{children}</main>
          <Footer />
        </AuthProvider>
      </body>
    </html>
  );
}
