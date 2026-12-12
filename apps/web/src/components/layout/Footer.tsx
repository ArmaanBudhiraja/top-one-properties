import Link from 'next/link';
import { MapPin, MessageCircle, Phone } from 'lucide-react';
import { BUSINESS_INFO } from '@top-one/shared';
import { BrandLogo } from '@/components/brand/BrandLogo';
import { buildPhoneHref, buildWhatsAppUrl } from '@/lib/utils';

const FOOTER_CATEGORIES = [
  { slug: 'residential-properties', name: 'Residential Properties' },
  { slug: 'commercial-properties', name: 'Commercial Properties' },
  { slug: 'residential-plots', name: 'Residential Plots' },
  { slug: 'commercial-plots', name: 'Commercial Plots' },
  { slug: 'agricultural-land', name: 'Agricultural Land' },
];

export function Footer() {
  const whatsappUrl = buildWhatsAppUrl(
    `Hello ${BUSINESS_INFO.ownerName}, I would like to enquire about properties in Ambala.`,
  );

  return (
    <footer className="border-t border-brand-gold/30 bg-brand-black text-brand-white">
      <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="grid gap-10 md:grid-cols-2 lg:grid-cols-4">
          <div className="space-y-4">
            <BrandLogo size="md" showText lightText />
            <p className="text-sm leading-relaxed text-neutral-300">
              Dedicated real estate advisory led by{' '}
              <span className="font-medium text-brand-white">
                {BUSINESS_INFO.ownerName}
              </span>{' '}
              ({BUSINESS_INFO.designation}), serving {BUSINESS_INFO.primaryMarket}.
            </p>
          </div>

          <div>
            <h3 className="text-xs font-semibold uppercase tracking-[0.16em] text-brand-champagne">
              Explore
            </h3>
            <ul className="mt-4 space-y-2.5 text-sm text-neutral-300">
              <li>
                <Link href="/" className="transition-colors hover:text-brand-champagne">
                  Home
                </Link>
              </li>
              <li>
                <Link
                  href="/properties"
                  className="transition-colors hover:text-brand-champagne"
                >
                  All Properties
                </Link>
              </li>
              <li>
                <Link href="/about" className="transition-colors hover:text-brand-champagne">
                  About Top One Properties
                </Link>
              </li>
              <li>
                <Link href="/contact" className="transition-colors hover:text-brand-champagne">
                  Contact & Office
                </Link>
              </li>
              <li>
                <Link href="/login" className="transition-colors hover:text-brand-champagne">
                  Customer Sign In
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="text-xs font-semibold uppercase tracking-[0.16em] text-brand-champagne">
              Property Categories
            </h3>
            <ul className="mt-4 space-y-2.5 text-sm text-neutral-300">
              {FOOTER_CATEGORIES.map((cat) => (
                <li key={cat.slug}>
                  <Link
                    href={`/properties?category=${cat.slug}`}
                    className="transition-colors hover:text-brand-champagne"
                  >
                    {cat.name}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h3 className="text-xs font-semibold uppercase tracking-[0.16em] text-brand-champagne">
              Direct Consultation
            </h3>
            <div className="mt-4 space-y-3 text-sm text-neutral-300">
              <div className="flex items-start gap-2.5">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-brand-gold" />
                <span>{BUSINESS_INFO.officeAddress}</span>
              </div>
              <a
                href={buildPhoneHref()}
                className="flex items-center gap-2.5 transition-colors hover:text-brand-champagne"
              >
                <Phone className="h-4 w-4 shrink-0 text-brand-gold" />
                <span>+91 {BUSINESS_INFO.phone}</span>
              </a>
              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 rounded-md border border-brand-gold/40 bg-brand-charcoal px-3.5 py-2 text-xs font-medium text-brand-champagne transition-colors hover:border-brand-gold hover:bg-brand-gold hover:text-brand-black"
              >
                <MessageCircle className="h-4 w-4" />
                WhatsApp Consultation
              </a>
            </div>
          </div>
        </div>

        <div className="mt-12 flex flex-col items-start justify-between gap-4 border-t border-white/10 pt-6 text-xs text-neutral-400 sm:flex-row sm:items-center">
          <p>
            © {new Date().getFullYear()} {BUSINESS_INFO.name}. {BUSINESS_INFO.tagline}
          </p>
          <p>Manav Chowk, Ambala City · Haryana, India</p>
        </div>
      </div>
    </footer>
  );
}

