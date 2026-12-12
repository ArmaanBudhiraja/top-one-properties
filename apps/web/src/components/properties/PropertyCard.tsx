'use client';

import Image from 'next/image';
import Link from 'next/link';
import { ArrowUpRight, Heart, MapPin, Maximize2 } from 'lucide-react';
import {
  AvailabilityStatus,
  ListingType,
  formatArea,
  formatInrPrice,
} from '@top-one/shared';
import { useAuth } from '@/components/auth/AuthContext';
import { Badge } from '@/components/ui/badge';
import {
  PublicProperty,
  resolveMediaUrl,
} from '@/lib/api/properties';

const LISTING_TYPE_LABELS: Record<ListingType, string> = {
  [ListingType.SALE]: 'For Sale',
  [ListingType.RENT]: 'For Rent',
  [ListingType.LEASE]: 'For Lease',
};

const AVAILABILITY_META: Record<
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

export function PropertyCard({ property }: { property: PublicProperty }) {
  const { isPropertySaved, toggleSavedProperty } = useAuth();
  const isSaved = isPropertySaved(property.id);
  const availability = AVAILABILITY_META[property.availabilityStatus];

  const locationDisplay = property.showExactLocation
    ? `${property.locality}, ${property.city}`
    : property.approximateAreaLabel;

  const priceDisplay =
    property.showPrice && property.price !== null
      ? `${formatInrPrice(property.price)}${
          property.listingType !== ListingType.SALE ? ' / month' : ''
        }`
      : 'Price on Request';

  const primaryMedia = property.media[0];
  const imageSrc = resolveMediaUrl(primaryMedia?.url || '/images/hero-villa.jpg');
  const imageAlt =
    primaryMedia?.altText || `${property.title} in ${locationDisplay}`;

  return (
    <article className="group flex flex-col overflow-hidden rounded-lg border border-neutral-200 bg-white transition-all duration-300 hover:border-brand-gold/60 hover:shadow-lg">
      <div className="relative aspect-[4/3] w-full overflow-hidden bg-brand-charcoal">
        <Link href={`/properties/${property.slug}`} className="block h-full w-full">
          <Image
            src={imageSrc}
            alt={imageAlt}
            fill
            sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
            className="object-cover transition-transform duration-500 group-hover:scale-[1.03]"
          />
        </Link>

        <div className="pointer-events-none absolute inset-x-0 top-0 flex items-start justify-between gap-2 p-3.5">
          <div className="flex flex-wrap gap-1.5">
            <Badge variant="champagne">
              {LISTING_TYPE_LABELS[property.listingType]}
            </Badge>
            {property.isFeatured ? <Badge variant="gold">Featured</Badge> : null}
          </div>
          <Badge variant={availability.variant}>{availability.label}</Badge>
        </div>

        <button
          type="button"
          aria-label={
            isSaved
              ? `Remove ${property.title} from favourites`
              : `Save ${property.title} to favourites`
          }
          aria-pressed={isSaved}
          onClick={() =>
            void toggleSavedProperty(
              property.id,
              `/properties/${property.slug}?action=save`,
            )
          }
          className={`absolute bottom-3 right-3 flex h-9 w-9 items-center justify-center rounded-full border backdrop-blur-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-gold ${
            isSaved
              ? 'border-brand-gold bg-brand-gold text-brand-black'
              : 'border-white/25 bg-brand-black/75 text-brand-white hover:border-brand-gold hover:text-brand-champagne'
          }`}
        >
          <Heart className={isSaved ? 'h-4 w-4 fill-current' : 'h-4 w-4'} />
        </button>
      </div>

      <div className="flex flex-1 flex-col justify-between p-5">
        <div>
          <div className="flex items-center justify-between gap-2 text-xs text-neutral-500">
            <span className="font-semibold uppercase tracking-[0.12em] text-brand-gold">
              {property.category.name}
            </span>
            <span className="font-mono text-[11px] text-neutral-400">
              {property.propertyCode}
            </span>
          </div>

          <h3 className="mt-2 font-serif text-xl font-semibold leading-snug text-brand-black transition-colors group-hover:text-brand-charcoal">
            <Link href={`/properties/${property.slug}`} className="hover:underline">
              {property.title}
            </Link>
          </h3>

          <p className="mt-2 flex items-center gap-1.5 text-xs text-neutral-600">
            <MapPin className="h-3.5 w-3.5 shrink-0 text-brand-gold" />
            <span className="truncate">{locationDisplay}</span>
          </p>
        </div>

        <div className="mt-5 flex items-end justify-between border-t border-neutral-100 pt-4">
          <div>
            <p className="font-serif text-xl font-semibold tabular-nums text-brand-black">
              {priceDisplay}
            </p>
            <p className="mt-0.5 flex items-center gap-1 text-xs tabular-nums text-neutral-500">
              <Maximize2 className="h-3 w-3 text-brand-gold" />
              {formatArea(property.areaValue, property.areaUnit)}
            </p>
          </div>

          <Link
            href={`/properties/${property.slug}`}
            className="inline-flex items-center gap-1 text-xs font-semibold uppercase tracking-[0.08em] text-brand-black transition-colors hover:text-brand-gold"
          >
            View
            <ArrowUpRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>
    </article>
  );
}
