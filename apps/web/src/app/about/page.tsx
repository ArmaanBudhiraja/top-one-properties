import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import {
  ArrowRight,
  Award,
  Building2,
  Handshake,
  MapPin,
  MessageCircle,
  Phone,
  ShieldCheck,
} from 'lucide-react';
import { BRAND_ASSETS, BUSINESS_INFO } from '@top-one/shared';
import { Button } from '@/components/ui/button';
import { fetchPublicCmsContent } from '@/lib/api/admin';
import { buildPhoneHref, buildWhatsAppUrl } from '@/lib/utils';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'About Us',
  description: `Learn about ${BUSINESS_INFO.name}, led by ${BUSINESS_INFO.ownerName} (${BUSINESS_INFO.designation}) at ${BUSINESS_INFO.officeAddress}.`,
};

const CORE_VALUES = [
  {
    icon: ShieldCheck,
    title: 'Clear Title & Verification First',
    description:
      'Every property shortlist begins with verifying ownership lineage, sector/HUDA approvals, and local revenue records before recommending a viewing.',
  },
  {
    icon: Handshake,
    title: 'Direct Principal Guidance',
    description:
      'You work directly with Deepak Budhiraja — ensuring accountable advice without layers of rotating brokers.',
  },
  {
    icon: Building2,
    title: 'Across Every Asset Type',
    description:
      'From residential kothis and builder floors to commercial showrooms, sector plots, and agricultural land across Ambala.',
  },
  {
    icon: Award,
    title: 'Long-Term Relationships',
    description:
      'Our tagline — Better Homes. Brighter Lives. — reflects our commitment to advising clients we will proudly serve for decades.',
  },
];

export default async function AboutPage() {
  const cms = await fetchPublicCmsContent().catch(() => null);
  const about = cms?.sections?.about_company?.content;
  const contact = cms?.sections?.site_contact?.content;
  const displayName = String(contact?.businessName || BUSINESS_INFO.name);
  const displayTagline = String(contact?.tagline || BUSINESS_INFO.tagline);
  const displayOwner = String(contact?.consultantName || BUSINESS_INFO.ownerName);
  const displayAddress = String(contact?.officeAddress || BUSINESS_INFO.officeAddress);
  const aboutSummary = String(
    about?.summary ||
      `Headquartered at ${displayAddress}, Top One Properties provides principled residential, commercial, and land advisory across Ambala and surrounding regions.`,
  );

  const whatsappUrl = buildWhatsAppUrl(
    `Hello ${displayOwner}, I would like to connect with ${displayName}.`,
  );

  return (
    <div>
      <section className="bg-brand-black py-16 text-brand-white sm:py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="max-w-3xl">
            <p className="text-xs font-semibold uppercase tracking-[0.22em] text-brand-champagne">
              About {displayName}
            </p>
            <h1 className="mt-4 font-serif text-4xl font-semibold leading-tight sm:text-5xl">
              {displayTagline}
            </h1>
            <p className="mt-5 text-base leading-relaxed text-neutral-300 sm:text-lg">
              {aboutSummary}
            </p>
          </div>
        </div>
      </section>

      <section className="bg-white py-16 sm:py-20">
        <div className="mx-auto grid max-w-7xl items-center gap-12 px-4 sm:px-6 lg:grid-cols-2 lg:px-8">
          <div className="space-y-5">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-brand-gold">
              Leadership & Story
            </p>
            <h2 className="font-serif text-3xl font-semibold text-brand-black sm:text-4xl">
              {BUSINESS_INFO.ownerName}
            </h2>
            <p className="text-sm font-semibold uppercase tracking-[0.12em] text-neutral-500">
              {BUSINESS_INFO.designation}
            </p>
            <p className="text-sm leading-relaxed text-neutral-700 sm:text-base">
              Real estate decisions carry lasting financial and personal weight.
              Top One Properties was established to give homebuyers, commercial
              tenants, and land investors in Ambala a calm, transparent advisory
              experience built on accurate local pricing, realistic comparables,
              and respectful negotiation.
            </p>
            <p className="text-sm leading-relaxed text-neutral-700 sm:text-base">
              Whether evaluating a corner plot in Sector 7, leasing a high-street
              showroom near Manav Chowk, or acquiring agricultural acreage along
              highway corridors, our focus stays simple: clarity at every step.
            </p>

            <div className="space-y-2 rounded-lg border border-neutral-200 bg-[#FAF9F6] p-5 text-sm">
              <p className="flex items-center gap-2 text-brand-black">
                <MapPin className="h-4 w-4 text-brand-gold" />
                <span>{BUSINESS_INFO.officeAddress}</span>
              </p>
              <p className="flex items-center gap-2 text-brand-black">
                <Phone className="h-4 w-4 text-brand-gold" />
                <a href={buildPhoneHref()} className="hover:underline">
                  +91 {BUSINESS_INFO.phone}
                </a>
              </p>
            </div>
          </div>

          <div className="space-y-4">
            <div className="relative aspect-[16/9] overflow-hidden rounded-lg border border-brand-gold/35 bg-brand-black shadow-lg">
              <Image
                src={BRAND_ASSETS.visitingCardPath}
                alt="Top One Properties visiting card — Deepak Budhiraja"
                fill
                sizes="(max-width: 1024px) 100vw, 560px"
                className="object-contain"
              />
            </div>
            <p className="text-center text-xs text-neutral-500">
              Official consultation card — {BUSINESS_INFO.officeAddress}
            </p>
          </div>
        </div>
      </section>

      <section className="border-t border-neutral-200 bg-[#F8F7F4] py-16 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <h2 className="font-serif text-3xl font-semibold text-brand-black sm:text-4xl">
            Our Guiding Principles
          </h2>
          <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {CORE_VALUES.map((val) => {
              const Icon = val.icon;
              return (
                <div
                  key={val.title}
                  className="rounded-lg border border-neutral-200 bg-white p-6"
                >
                  <Icon className="h-6 w-6 text-brand-gold" />
                  <h3 className="mt-4 font-serif text-xl font-semibold text-brand-black">
                    {val.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-neutral-600">
                    {val.description}
                  </p>
                </div>
              );
            })}
          </div>

          <div className="mt-12 flex flex-wrap gap-3">
            <Button variant="gold" size="lg" asChild>
              <Link href="/properties">
                Explore Properties
                <ArrowRight className="h-4 w-4" />
              </Link>
            </Button>
            <Button variant="outline" size="lg" asChild>
              <a href={whatsappUrl} target="_blank" rel="noopener noreferrer">
                <MessageCircle className="h-4 w-4" />
                Message on WhatsApp
              </a>
            </Button>
          </div>
        </div>
      </section>
    </div>
  );
}

