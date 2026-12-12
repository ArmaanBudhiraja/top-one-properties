import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import {
  ArrowRight,
  Award,
  CheckCircle2,
  Compass,
  FileCheck2,
  MapPin,
  MessageCircle,
  Phone,
  Quote,
  Shield,
} from 'lucide-react';
import { BRAND_ASSETS, BUSINESS_INFO } from '@top-one/shared';
import { HeroSearchForm } from '@/components/home/HeroSearchForm';
import { PropertyCard } from '@/components/properties/PropertyCard';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { EmptyState, ErrorState } from '@/components/ui/state-views';
import { SAMPLE_TESTIMONIALS } from '@/data/mock-properties';
import {
  fetchPublicCmsContent,
  PublicCmsResponse,
} from '@/lib/api/admin';
import {
  fetchFeaturedProperties,
  fetchProperties,
  fetchPropertyCategories,
  PublicProperty,
  PublicPropertyCategory,
} from '@/lib/api/properties';
import { buildPhoneHref, buildWhatsAppUrl } from '@/lib/utils';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: `${BUSINESS_INFO.name} — ${BUSINESS_INFO.tagline} | Real Estate in Ambala`,
  description: `Discover verified residential, commercial, plot, and agricultural properties in Ambala City and surrounding areas with ${BUSINESS_INFO.ownerName}.`,
};

const CATEGORY_IMAGE_BY_SLUG: Record<string, string> = {
  'residential-properties': '/images/prop-residence-1.jpg',
  'commercial-properties': '/images/prop-commercial.jpg',
  'residential-plots': '/images/prop-plot.jpg',
  'commercial-plots': '/images/prop-commercial.jpg',
  'agricultural-land': '/images/prop-agricultural.jpg',
  other: '/images/hero-villa.jpg',
};

const WHY_CHOOSE_PILLARS = [
  {
    icon: Compass,
    title: 'Deep Ambala Market Insight',
    description:
      'Decades of on-ground insight across Sector 7, Sector 9, Model Town, Manav Chowk, and Ambala highway corridors.',
  },
  {
    icon: FileCheck2,
    title: 'Verified Documentation',
    description:
      'Careful attention to title clarity, HUDA/sector norms, jamabandi records, and transparent registry milestones.',
  },
  {
    icon: Shield,
    title: 'Honest, Principal-Led Advice',
    description:
      'Direct guidance from Deepak Budhiraja — no inflated promises, no hidden fees, and clear valuation perspective.',
  },
  {
    icon: Award,
    title: 'End-to-End Site & Deal Support',
    description:
      'From shortlisting and private site inspections to negotiation and final handover, every step is personally coordinated.',
  },
];

export default async function HomePage() {
  let featuredProperties: PublicProperty[] = [];
  let recentProperties: PublicProperty[] = [];
  let categories: PublicPropertyCategory[] = [];
  let cmsData: PublicCmsResponse | null = null;
  let catalogError: string | null = null;

  try {
    const [featuredRes, recentRes, categoriesRes, publicCms] =
      await Promise.all([
        fetchFeaturedProperties(),
        fetchProperties({ sort: 'newest', limit: 3 }),
        fetchPropertyCategories(),
        fetchPublicCmsContent().catch(() => null),
      ]);
    featuredProperties = featuredRes.slice(0, 3);
    recentProperties = recentRes.items.slice(0, 3);
    categories = categoriesRes;
    cmsData = publicCms;
  } catch (error) {
    catalogError =
      error instanceof Error
        ? error.message
        : 'Unable to connect to the live property catalog.';
  }

  const heroContent = cmsData?.sections?.home_hero?.content;
  const aboutContent = cmsData?.sections?.about_company?.content;
  const contactContent = cmsData?.sections?.site_contact?.content;
  const publishedTestimonials = cmsData?.testimonials || [];
  const heroBadge = String(
    heroContent?.badgeText ||
      contactContent?.officeAddress ||
      BUSINESS_INFO.officeAddress,
  );
  const heroHeadline = String(
    heroContent?.headline || BUSINESS_INFO.tagline,
  );
  const heroSubheadline = String(
    heroContent?.subheadline ||
      `Curated residential homes, high-street commercial properties, clear-title plots, and prime agricultural land guided personally by ${BUSINESS_INFO.ownerName}.`,
  );
  const aboutSummary = String(
    aboutContent?.summary ||
      `Based at ${BUSINESS_INFO.officeAddress}, Top One Properties was founded by ${BUSINESS_INFO.ownerName} with a clear philosophy: every property transaction involves a family's savings or a business's future, and deserves unhurried, transparent guidance.`,
  );
  const displayPhone = String(contactContent?.phone || BUSINESS_INFO.phone);
  const displayConsultant = String(
    contactContent?.consultantName || BUSINESS_INFO.ownerName,
  );

  const whatsappUrl = buildWhatsAppUrl(
    `Hello ${BUSINESS_INFO.ownerName}, I would like to discuss property options in Ambala.`,
  );

  return (
    <div>
      {/* 1. Hero Section */}
      <section className="relative overflow-hidden bg-brand-black text-brand-white">
        <div className="absolute inset-0">
          <Image
            src="/images/hero-villa.jpg"
            alt="Luxury contemporary Indian residence at dusk"
            fill
            sizes="100vw"
            className="object-cover opacity-50"
            priority
          />
          <div className="absolute inset-0 bg-gradient-to-t from-brand-black via-brand-black/65 to-brand-black/45" />
        </div>

        <div className="relative mx-auto max-w-7xl px-4 pb-16 pt-20 sm:px-6 sm:pb-24 sm:pt-28 lg:px-8">
          <div className="max-w-3xl">
            <p className="inline-flex items-center gap-2 border-l-2 border-brand-gold pl-3 text-xs font-semibold uppercase tracking-[0.22em] text-brand-champagne">
              {heroBadge}
            </p>
            <h1 className="mt-5 font-serif text-4xl font-semibold leading-[1.08] tracking-tight text-brand-white sm:text-5xl lg:text-6xl">
              {heroHeadline}
              <span className="mt-2 block text-brand-champagne">
                Trusted Real Estate in Ambala.
              </span>
            </h1>
            <p className="mt-5 max-w-2xl text-base leading-relaxed text-neutral-200 sm:text-lg">
              {heroSubheadline}
            </p>
          </div>

          <div className="mt-10 max-w-5xl">
            <HeroSearchForm categories={categories} />
          </div>

          <div className="mt-8 flex flex-wrap items-center gap-x-8 gap-y-3 text-xs text-neutral-300">
            <span className="inline-flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-brand-gold" />
              Residential, Commercial & Land Advisory
            </span>
            <span className="inline-flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-brand-gold" />
              Ambala City & Surrounding Areas
            </span>
            <span className="inline-flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-brand-gold" />
              Direct Principal Consultation
            </span>
          </div>
        </div>
      </section>

      {/* 2. Featured Properties */}
      <section className="bg-white py-16 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col items-start justify-between gap-4 border-b border-neutral-200 pb-6 sm:flex-row sm:items-end">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-brand-gold">
                Curated Selection
              </p>
              <h2 className="mt-2 font-serif text-3xl font-semibold text-brand-black sm:text-4xl">
                Featured Properties
              </h2>
            </div>
            <Button variant="outline" asChild>
              <Link href="/properties">
                View All Properties
                <ArrowRight className="h-4 w-4" />
              </Link>
            </Button>
          </div>

          <div className="mt-10">
            {catalogError ? (
              <ErrorState
                title="Live properties temporarily unavailable"
                description={catalogError}
              />
            ) : featuredProperties.length === 0 ? (
              <EmptyState
                title="No featured listings published yet"
                description="Explore all available properties in our Ambala catalog."
              />
            ) : (
              <div className="grid gap-7 md:grid-cols-2 lg:grid-cols-3">
                {featuredProperties.map((property) => (
                  <PropertyCard key={property.id} property={property} />
                ))}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* 3. Property Categories */}
      <section className="border-y border-neutral-200 bg-[#F8F7F4] py-16 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-brand-gold">
              Asset Classes
            </p>
            <h2 className="mt-2 font-serif text-3xl font-semibold text-brand-black sm:text-4xl">
              Explore by Property Category
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-neutral-600">
              From family homes in established sectors to commercial frontage and
              highway acreage.
            </p>
          </div>

          {categories.length > 0 ? (
            <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {categories.map((category) => (
                <Link
                  key={category.id}
                  href={`/properties?category=${category.slug}`}
                  className="group relative flex h-56 flex-col justify-end overflow-hidden rounded-lg border border-neutral-200 bg-brand-black p-6 text-brand-white transition-all hover:border-brand-gold"
                >
                  <Image
                    src={
                      CATEGORY_IMAGE_BY_SLUG[category.slug] ||
                      '/images/hero-villa.jpg'
                    }
                    alt={category.name}
                    fill
                    sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
                    className="object-cover opacity-55 transition-transform duration-500 group-hover:scale-105"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-brand-black via-brand-black/55 to-transparent" />
                  <div className="relative z-10">
                    <h3 className="font-serif text-2xl font-semibold text-brand-white">
                      {category.name}
                    </h3>
                    {category.description ? (
                      <p className="mt-1 text-xs leading-relaxed text-neutral-200">
                        {category.description}
                      </p>
                    ) : null}
                    <span className="mt-3 inline-flex items-center gap-1 text-xs font-semibold uppercase tracking-[0.12em] text-brand-champagne">
                      Browse ({category.publishedCount})
                      <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-1" />
                    </span>
                  </div>
                </Link>
              ))}
            </div>
          ) : (
            <div className="mt-8">
              <ErrorState
                title="Categories unavailable"
                description={
                  catalogError || 'Unable to load property categories.'
                }
              />
            </div>
          )}
        </div>
      </section>

      {/* 4. Recently Added Properties */}
      <section className="bg-white py-16 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col items-start justify-between gap-4 border-b border-neutral-200 pb-6 sm:flex-row sm:items-end">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-brand-gold">
                Latest Listings
              </p>
              <h2 className="mt-2 font-serif text-3xl font-semibold text-brand-black sm:text-4xl">
                Recently Added Properties
              </h2>
            </div>
            <Link
              href="/properties?sort=newest"
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-brand-black transition-colors hover:text-brand-gold"
            >
              Explore Full Catalog
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          <div className="mt-10">
            {catalogError ? (
              <ErrorState
                title="Recent listings unavailable"
                description={catalogError}
              />
            ) : recentProperties.length === 0 ? (
              <EmptyState
                title="No listings published yet"
                description="New properties added by Top One Properties will appear here automatically."
              />
            ) : (
              <div className="grid gap-7 md:grid-cols-2 lg:grid-cols-3">
                {recentProperties.map((property) => (
                  <PropertyCard key={property.id} property={property} />
                ))}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* 5. About Top One Properties */}
      <section className="bg-brand-charcoal py-16 text-brand-white sm:py-24">
        <div className="mx-auto grid max-w-7xl items-center gap-12 px-4 sm:px-6 lg:grid-cols-2 lg:px-8">
          <div className="space-y-6">
            <p className="text-xs font-semibold uppercase tracking-[0.22em] text-brand-champagne">
              About Top One Properties
            </p>
            <h2 className="font-serif text-3xl font-semibold leading-tight sm:text-4xl">
              Personal Real Estate Counsel Rooted in Integrity.
            </h2>
            <p className="text-sm leading-relaxed text-neutral-200 sm:text-base">
              {aboutSummary}
            </p>
            <div className="grid grid-cols-2 gap-4 border-y border-white/10 py-5 text-sm">
              <div>
                <p className="text-xs uppercase tracking-[0.14em] text-brand-gold">
                  Principal Consultant
                </p>
                <p className="mt-1 font-medium text-brand-white">
                  {displayConsultant}
                </p>
              </div>
              <div>
                <p className="text-xs uppercase tracking-[0.14em] text-brand-gold">
                  Direct Office Line
                </p>
                <p className="mt-1 font-medium tabular-nums text-brand-white">
                  +91 {displayPhone}
                </p>
              </div>
            </div>
            <div className="flex flex-wrap gap-3">
              <Button variant="gold" asChild>
                <Link href="/about">
                  Our Story & Values
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </Button>
              <Button variant="outlineLight" asChild>
                <Link href="/contact">Visit Our Office</Link>
              </Button>
            </div>
          </div>

          <div className="relative aspect-[16/9] overflow-hidden rounded-lg border border-brand-gold/35 bg-brand-black shadow-2xl">
            <Image
              src={BRAND_ASSETS.visitingCardPath}
              alt="Top One Properties — Deepak Budhiraja Real Estate Consultant visiting card"
              fill
              sizes="(max-width: 1024px) 100vw, 560px"
              className="object-contain"
            />
          </div>
        </div>
      </section>

      {/* 6. Why Choose Us */}
      <section className="bg-white py-16 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-brand-gold">
              The Top One Standard
            </p>
            <h2 className="mt-2 font-serif text-3xl font-semibold text-brand-black sm:text-4xl">
              Why Families & Investors Choose Us
            </h2>
          </div>

          <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {WHY_CHOOSE_PILLARS.map((pillar) => {
              const Icon = pillar.icon;
              return (
                <div
                  key={pillar.title}
                  className="rounded-lg border border-neutral-200 bg-[#FAF9F6] p-6 transition-colors hover:border-brand-gold/60"
                >
                  <div className="flex h-11 w-11 items-center justify-center rounded-md border border-brand-gold/40 bg-brand-black text-brand-champagne">
                    <Icon className="h-5 w-5" />
                  </div>
                  <h3 className="mt-5 font-serif text-xl font-semibold text-brand-black">
                    {pillar.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-neutral-600">
                    {pillar.description}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 7. Client Testimonials (CMS or Explicit Sample Placeholders) */}
      <section className="border-t border-neutral-200 bg-[#F8F7F4] py-16 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col items-start justify-between gap-3 sm:flex-row sm:items-end">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-brand-gold">
                Client Perspectives
              </p>
              <h2 className="mt-2 font-serif text-3xl font-semibold text-brand-black sm:text-4xl">
                Voices from Ambala
              </h2>
            </div>
            {publishedTestimonials.length === 0 ? (
              <Badge variant="outline">
                Sample Placeholders — Pending Verified Client Reviews
              </Badge>
            ) : null}
          </div>

          <div className="mt-10 grid gap-6 md:grid-cols-3">
            {publishedTestimonials.length > 0
              ? publishedTestimonials.map((item) => (
                  <blockquote
                    key={item.id}
                    className="flex flex-col justify-between rounded-lg border border-neutral-200 bg-white p-6"
                  >
                    <div>
                      <Quote className="h-6 w-6 text-brand-gold/70" />
                      <p className="mt-4 text-sm leading-relaxed text-neutral-700">
                        “{item.quote}”
                      </p>
                    </div>
                    <footer className="mt-6 border-t border-neutral-100 pt-4">
                      <p className="text-sm font-semibold text-brand-black">
                        {item.customerName}
                      </p>
                      {item.location ? (
                        <p className="text-xs text-neutral-500">
                          {item.location}
                        </p>
                      ) : null}
                    </footer>
                  </blockquote>
                ))
              : SAMPLE_TESTIMONIALS.map((item) => (
                  <blockquote
                    key={item.id}
                    className="flex flex-col justify-between rounded-lg border border-neutral-200 bg-white p-6"
                  >
                    <div>
                      <Quote className="h-6 w-6 text-brand-gold/70" />
                      <p className="mt-4 text-sm leading-relaxed text-neutral-700">
                        “{item.quote}”
                      </p>
                    </div>
                    <footer className="mt-6 border-t border-neutral-100 pt-4">
                      <p className="text-sm font-semibold text-brand-black">
                        {item.name}
                      </p>
                      <p className="text-xs text-neutral-500">
                        {item.propertyType} · {item.location}
                      </p>
                    </footer>
                  </blockquote>
                ))}
          </div>
        </div>
      </section>

      {/* 8. Contact & Enquiry CTA */}
      <section className="bg-brand-black py-16 text-brand-white sm:py-20">
        <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-8 px-4 sm:px-6 lg:flex-row lg:items-center lg:px-8">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-brand-champagne">
              Start a Conversation
            </p>
            <h2 className="mt-2 font-serif text-3xl font-semibold sm:text-4xl">
              Looking to Buy, Sell, Rent, or Invest in Ambala?
            </h2>
            <p className="mt-3 flex items-center gap-2 text-sm text-neutral-300">
              <MapPin className="h-4 w-4 shrink-0 text-brand-gold" />
              Office: {BUSINESS_INFO.officeAddress}
            </p>
          </div>

          <div className="flex flex-wrap gap-3">
            <Button variant="gold" size="lg" asChild>
              <a href={buildPhoneHref()}>
                <Phone className="h-4 w-4" />
                Call {BUSINESS_INFO.phone}
              </a>
            </Button>
            <Button variant="outlineLight" size="lg" asChild>
              <a href={whatsappUrl} target="_blank" rel="noopener noreferrer">
                <MessageCircle className="h-4 w-4" />
                WhatsApp
              </a>
            </Button>
            <Button variant="outlineLight" size="lg" asChild>
              <Link href="/contact">Send Enquiry</Link>
            </Button>
          </div>
        </div>
      </section>
    </div>
  );
}
