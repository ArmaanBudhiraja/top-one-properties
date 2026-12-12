import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  EyeOff,
  MapPin,
  Maximize2,
  ShieldCheck,
} from 'lucide-react';
import {
  AvailabilityStatus,
  BUSINESS_INFO,
  ListingType,
  formatArea,
  formatInrPrice,
} from '@top-one/shared';
import { PropertyDetailActions } from '@/components/properties/PropertyDetailActions';
import { PropertyGallery } from '@/components/properties/PropertyGallery';
import { Badge } from '@/components/ui/badge';
import { ErrorState } from '@/components/ui/state-views';
import {
  fetchPropertyBySlug,
  PublicPropertyAttribute,
  resolveMediaUrl,
} from '@/lib/api/properties';

export const dynamic = 'force-dynamic';

const AVAILABILITY_LABELS: Record<
  AvailabilityStatus,
  { label: string; variant: 'available' | 'underOffer' | 'closed' }
> = {
  [AvailabilityStatus.AVAILABLE]: { label: 'Available', variant: 'available' },
  [AvailabilityStatus.RESERVED]: {
    label: 'Reserved',
    variant: 'underOffer',
  },
  [AvailabilityStatus.UNDER_OFFER]: {
    label: 'Under Offer',
    variant: 'underOffer',
  },
  [AvailabilityStatus.SOLD]: { label: 'Sold', variant: 'closed' },
  [AvailabilityStatus.RENTED]: { label: 'Rented', variant: 'closed' },
  [AvailabilityStatus.LEASED]: { label: 'Leased', variant: 'closed' },
};

const LISTING_LABELS: Record<ListingType, string> = {
  [ListingType.SALE]: 'For Sale',
  [ListingType.RENT]: 'For Rent',
  [ListingType.LEASE]: 'For Lease',
};

function formatAttributeValue(attr: PublicPropertyAttribute): string {
  if (typeof attr.value === 'boolean') {
    return attr.value ? 'Yes' : 'No';
  }
  if (Array.isArray(attr.value)) {
    return attr.value.join(', ');
  }
  return attr.unit ? `${attr.value} ${attr.unit}` : String(attr.value);
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;

  try {
    const property = await fetchPropertyBySlug(slug);
    if (!property) {
      return { title: 'Property Not Found' };
    }

    const location = property.showExactLocation
      ? `${property.locality}, ${property.city}`
      : property.approximateAreaLabel;

    const ogImage = resolveMediaUrl(
      property.media[0]?.url || '/images/hero-villa.jpg',
    );

    return {
      title: property.seoTitle || `${property.title} — ${location}`,
      description: property.seoDescription || property.description,
      openGraph: {
        title: property.seoTitle || `${property.title} | ${BUSINESS_INFO.name}`,
        description:
          property.seoDescription ||
          `${property.category.name} (${formatArea(
            property.areaValue,
            property.areaUnit,
          )}) in ${location}`,
        images: [{ url: ogImage, alt: property.title }],
      },
    };
  } catch {
    return {
      title: 'Property Details',
      description: `${BUSINESS_INFO.name} property details.`,
    };
  }
}

export default async function PropertyDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;

  let property = null;
  let fetchError: string | null = null;

  try {
    property = await fetchPropertyBySlug(slug);
  } catch (err) {
    fetchError =
      err instanceof Error
        ? err.message
        : 'Unable to load property details right now.';
  }

  if (fetchError) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-16 sm:px-6 lg:px-8">
        <ErrorState
          title="Unable to load property details"
          description={fetchError}
        />
      </div>
    );
  }

  if (!property) {
    notFound();
  }

  const availability = AVAILABILITY_LABELS[property.availabilityStatus];
  const locationDisplay = property.showExactLocation
    ? property.addressLine || `${property.locality}, ${property.city}`
    : property.approximateAreaLabel;

  const priceDisplay =
    property.showPrice && property.price !== null
      ? `${formatInrPrice(property.price)}${
          property.listingType !== ListingType.SALE ? ' / month' : ''
        }`
      : 'Price on Request';

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="mb-6">
        <Link
          href="/properties"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-neutral-600 transition-colors hover:text-brand-black"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Listings
        </Link>
      </div>

      <div className="grid gap-10 lg:grid-cols-[1fr_380px]">
        <div className="space-y-8">
          <PropertyGallery title={property.title} images={property.media} />

          <div>
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="gold">{property.category.name}</Badge>
              <Badge variant="default">
                {LISTING_LABELS[property.listingType]}
              </Badge>
              <Badge variant={availability.variant}>{availability.label}</Badge>
              <span className="font-mono text-xs text-neutral-500">
                ID: {property.propertyCode}
              </span>
            </div>

            <h1 className="mt-4 font-serif text-3xl font-semibold text-brand-black sm:text-4xl">
              {property.title}
            </h1>

            <p className="mt-3 flex items-start gap-2 text-sm text-neutral-600">
              <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-brand-gold" />
              <span>{locationDisplay}</span>
            </p>

            {!property.showExactLocation ? (
              <p className="mt-2 inline-flex items-center gap-1.5 rounded bg-neutral-100 px-2.5 py-1 text-xs text-neutral-600">
                <EyeOff className="h-3.5 w-3.5 text-brand-gold" />
                Approximate location shown for owner privacy; exact site details
                shared during scheduled consultation.
              </p>
            ) : null}
          </div>

          <section className="border-t border-neutral-200 pt-6">
            <h2 className="font-serif text-2xl font-semibold text-brand-black">
              Overview
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-neutral-700 sm:text-base">
              {property.description}
            </p>
          </section>

          {property.features.length > 0 ? (
            <section className="border-t border-neutral-200 pt-6">
              <h2 className="font-serif text-2xl font-semibold text-brand-black">
                Features & Highlights
              </h2>
              <ul className="mt-4 grid gap-3 sm:grid-cols-2">
                {property.features.map((feat) => (
                  <li
                    key={feat}
                    className="flex items-center gap-2.5 text-sm text-neutral-700"
                  >
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-brand-gold" />
                    <span>{feat}</span>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          <section className="border-t border-neutral-200 pt-6">
            <h2 className="font-serif text-2xl font-semibold text-brand-black">
              Property Attributes
            </h2>
            <dl className="mt-4 grid gap-4 rounded-lg border border-neutral-200 bg-[#FAF9F6] p-5 sm:grid-cols-2">
              <div>
                <dt className="text-xs font-semibold uppercase tracking-[0.1em] text-neutral-500">
                  Measured Area
                </dt>
                <dd className="mt-1 text-sm font-medium text-brand-black">
                  {formatArea(property.areaValue, property.areaUnit)}
                </dd>
              </div>
              <div>
                <dt className="text-xs font-semibold uppercase tracking-[0.1em] text-neutral-500">
                  Availability
                </dt>
                <dd className="mt-1 text-sm font-medium text-brand-black">
                  {availability.label}
                </dd>
              </div>
              {property.attributes.map((attr) => (
                <div key={attr.key}>
                  <dt className="text-xs font-semibold uppercase tracking-[0.1em] text-neutral-500">
                    {attr.label}
                  </dt>
                  <dd className="mt-1 text-sm font-medium text-brand-black">
                    {formatAttributeValue(attr)}
                  </dd>
                </div>
              ))}
            </dl>
          </section>
        </div>

        <aside className="space-y-6">
          <div className="sticky top-24 rounded-lg border border-brand-gold/35 bg-white p-6 shadow-sm">
            <div className="border-b border-neutral-200 pb-5">
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-neutral-500">
                {property.showPrice ? 'Asking Price' : 'Pricing'}
              </p>
              <p className="mt-1 font-serif text-3xl font-semibold tabular-nums text-brand-black">
                {priceDisplay}
              </p>
              {property.showPrice && property.priceNegotiable ? (
                <p className="mt-1 text-xs font-medium text-brand-gold">
                  Negotiable for serious buyers
                </p>
              ) : null}

              <div className="mt-4 flex items-center gap-2 text-sm text-neutral-700">
                <Maximize2 className="h-4 w-4 text-brand-gold" />
                <span className="tabular-nums font-medium">
                  {formatArea(property.areaValue, property.areaUnit)}
                </span>
              </div>
            </div>

            <div className="pt-5">
              <Suspense
                fallback={
                  <div className="h-44 animate-pulse rounded bg-neutral-100" />
                }
              >
                <PropertyDetailActions
                  propertyId={property.id}
                  slug={property.slug}
                  title={property.title}
                  propertyCode={property.propertyCode}
                />
              </Suspense>
            </div>

            <div className="mt-6 flex items-start gap-2.5 rounded-md border border-neutral-200 bg-[#FAF9F6] p-3.5 text-xs text-neutral-600">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-brand-gold" />
              <div>
                <p className="font-semibold text-brand-black">
                  {BUSINESS_INFO.ownerName}
                </p>
                <p>
                  {BUSINESS_INFO.designation} · {BUSINESS_INFO.officeAddress}
                </p>
              </div>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
