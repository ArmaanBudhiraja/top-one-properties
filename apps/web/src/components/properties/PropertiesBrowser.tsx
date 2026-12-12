'use client';

import { useCallback, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  RotateCcw,
  Search,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import {
  AREA_UNITS,
  AreaUnit,
  AvailabilityStatus,
  ListingType,
} from '@top-one/shared';
import { PropertyCard } from '@/components/properties/PropertyCard';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  EmptyState,
  ErrorState,
  LoadingGridSkeleton,
} from '@/components/ui/state-views';
import {
  fetchProperties,
  fetchPropertyCategories,
  PaginatedPropertiesResponse,
  PublicPropertyCategory,
} from '@/lib/api/properties';

const PAGE_SIZE = 6;

export function PropertiesBrowser() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);
  const [categories, setCategories] = useState<PublicPropertyCategory[]>([]);
  const [data, setData] = useState<PaginatedPropertiesResponse | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const q = searchParams.get('q') || '';
  const category = searchParams.get('category') || 'all';
  const listingType = searchParams.get('listingType') || 'all';
  const availabilityStatus = searchParams.get('availabilityStatus') || 'all';
  const minPrice = searchParams.get('minPrice') || '';
  const maxPrice = searchParams.get('maxPrice') || '';
  const minArea = searchParams.get('minArea') || '';
  const maxArea = searchParams.get('maxArea') || '';
  const areaUnit =
    (searchParams.get('areaUnit') as AreaUnit) || AreaUnit.SQ_YD;
  const sort = searchParams.get('sort') || 'newest';
  const page = Math.max(1, Number(searchParams.get('page') || '1') || 1);

  const loadCatalog = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const [catList, listingRes] = await Promise.all([
        fetchPropertyCategories(),
        fetchProperties({
          q,
          category,
          listingType,
          availabilityStatus,
          minPrice,
          maxPrice,
          minArea,
          maxArea,
          areaUnit,
          sort,
          page,
          limit: PAGE_SIZE,
        }),
      ]);
      setCategories(catList);
      setData(listingRes);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to load properties from the server.',
      );
      setData(null);
    } finally {
      setIsLoading(false);
    }
  }, [
    q,
    category,
    listingType,
    availabilityStatus,
    minPrice,
    maxPrice,
    minArea,
    maxArea,
    areaUnit,
    sort,
    page,
  ]);

  useEffect(() => {
    loadCatalog();
  }, [loadCatalog]);

  function updateParams(updates: Record<string, string | null>) {
    const next = new URLSearchParams(searchParams.toString());
    for (const [key, val] of Object.entries(updates)) {
      if (!val || val === 'all') {
        next.delete(key);
      } else {
        next.set(key, val);
      }
    }
    if (!('page' in updates)) {
      next.delete('page');
    }
    const qs = next.toString();
    router.replace(qs ? `/properties?${qs}` : '/properties', { scroll: false });
  }

  function resetAllFilters() {
    router.replace('/properties', { scroll: false });
  }

  const filterForm = (
    <div className="space-y-5">
      <div className="space-y-1.5">
        <Label htmlFor="filter-q">Keyword or Location</Label>
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-3.5 h-4 w-4 text-neutral-400" />
          <Input
            id="filter-q"
            value={q}
            onChange={(e) => updateParams({ q: e.target.value })}
            placeholder="Sector 7, Showroom, Plot..."
            className="pl-9"
          />
        </div>
      </div>

      <div className="space-y-1.5">
        <Label>Category</Label>
        <Select
          value={category}
          onValueChange={(val) => updateParams({ category: val })}
        >
          <SelectTrigger aria-label="Filter by category">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Categories</SelectItem>
            {categories.map((cat) => (
              <SelectItem key={cat.id} value={cat.slug}>
                {cat.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="space-y-1.5">
        <Label>Transaction Type</Label>
        <Select
          value={listingType}
          onValueChange={(val) => updateParams({ listingType: val })}
        >
          <SelectTrigger aria-label="Filter by transaction type">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All (Sale, Rent & Lease)</SelectItem>
            <SelectItem value={ListingType.SALE}>For Sale</SelectItem>
            <SelectItem value={ListingType.RENT}>For Rent</SelectItem>
            <SelectItem value={ListingType.LEASE}>For Lease</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <div className="space-y-1.5">
        <Label>Availability</Label>
        <Select
          value={availabilityStatus}
          onValueChange={(val) => updateParams({ availabilityStatus: val })}
        >
          <SelectTrigger aria-label="Filter by availability">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Statuses</SelectItem>
            <SelectItem value={AvailabilityStatus.AVAILABLE}>
              Available
            </SelectItem>
            <SelectItem value={AvailabilityStatus.RESERVED}>
              Reserved
            </SelectItem>
            <SelectItem value={AvailabilityStatus.UNDER_OFFER}>
              Under Offer
            </SelectItem>
            <SelectItem value={AvailabilityStatus.SOLD}>Sold</SelectItem>
            <SelectItem value={AvailabilityStatus.RENTED}>Rented</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <div className="space-y-1.5">
        <Label>Price Range (INR)</Label>
        <div className="grid grid-cols-2 gap-2">
          <Input
            type="number"
            min={0}
            aria-label="Minimum price in INR"
            value={minPrice}
            onChange={(e) => updateParams({ minPrice: e.target.value })}
            placeholder="Min ₹"
          />
          <Input
            type="number"
            min={0}
            aria-label="Maximum price in INR"
            value={maxPrice}
            onChange={(e) => updateParams({ maxPrice: e.target.value })}
            placeholder="Max ₹"
          />
        </div>
      </div>

      <div className="space-y-2">
        <Label>Area & Unit</Label>
        <Select
          value={areaUnit}
          onValueChange={(val) => updateParams({ areaUnit: val })}
        >
          <SelectTrigger aria-label="Area measurement unit">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {Object.values(AREA_UNITS).map((u) => (
              <SelectItem key={u.unit} value={u.unit}>
                {u.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <div className="grid grid-cols-2 gap-2">
          <Input
            type="number"
            min={0}
            aria-label="Minimum area"
            value={minArea}
            onChange={(e) => updateParams({ minArea: e.target.value })}
            placeholder="Min area"
          />
          <Input
            type="number"
            min={0}
            aria-label="Maximum area"
            value={maxArea}
            onChange={(e) => updateParams({ maxArea: e.target.value })}
            placeholder="Max area"
          />
        </div>
      </div>

      <Button
        type="button"
        variant="outline"
        onClick={resetAllFilters}
        className="w-full"
      >
        <RotateCcw className="h-4 w-4" />
        Reset All Filters
      </Button>
    </div>
  );

  const items = data?.items ?? [];
  const meta = data?.meta;

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="mb-8 flex flex-col justify-between gap-4 border-b border-neutral-200 pb-6 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-brand-gold">
            Ambala & Surrounding Areas
          </p>
          <h1 className="mt-2 font-serif text-3xl font-semibold text-brand-black sm:text-4xl">
            Property Listings
          </h1>
          <p className="mt-1 text-sm text-neutral-600">
            {isLoading
              ? 'Loading live listings...'
              : meta
                ? `Showing ${items.length} of ${meta.total} verified listings`
                : 'Live property catalog'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <Button
            type="button"
            variant="outline"
            onClick={() => setMobileFiltersOpen((prev) => !prev)}
            className="lg:hidden"
          >
            <SlidersHorizontal className="h-4 w-4" />
            Filters
          </Button>

          <div className="w-48">
            <Select value={sort} onValueChange={(val) => updateParams({ sort: val })}>
              <SelectTrigger aria-label="Sort properties">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="newest">Newest First</SelectItem>
                <SelectItem value="price-asc">Price: Low to High</SelectItem>
                <SelectItem value="price-desc">Price: High to Low</SelectItem>
                <SelectItem value="area-desc">Largest Area</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
      </div>

      {mobileFiltersOpen ? (
        <div className="mb-8 rounded-lg border border-neutral-200 bg-[#FAF9F6] p-5 lg:hidden">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="font-serif text-xl font-semibold">Refine Search</h2>
            <button
              type="button"
              aria-label="Close filters"
              onClick={() => setMobileFiltersOpen(false)}
              className="rounded p-1 text-neutral-500 hover:bg-neutral-200"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          {filterForm}
        </div>
      ) : null}

      <div className="grid gap-8 lg:grid-cols-[280px_1fr]">
        <aside
          aria-label="Property filters"
          className="hidden h-fit rounded-lg border border-neutral-200 bg-[#FAF9F6] p-6 lg:block"
        >
          <h2 className="mb-5 font-serif text-2xl font-semibold text-brand-black">
            Filter Listings
          </h2>
          {filterForm}
        </aside>

        <div>
          {isLoading ? (
            <LoadingGridSkeleton count={6} />
          ) : error ? (
            <ErrorState
              title="Unable to load listings"
              description={error}
              onRetry={loadCatalog}
            />
          ) : items.length === 0 ? (
            <EmptyState
              title="No matching properties found"
              description="Try widening your price range, changing the Indian area measurement unit, or resetting active filters."
              actionLabel="Clear Filters"
              onAction={resetAllFilters}
            />
          ) : (
            <>
              <div className="grid gap-6 sm:grid-cols-2">
                {items.map((property) => (
                  <PropertyCard key={property.id} property={property} />
                ))}
              </div>

              {meta && meta.totalPages > 1 ? (
                <nav
                  aria-label="Listings pagination"
                  className="mt-10 flex items-center justify-center gap-2 border-t border-neutral-200 pt-8"
                >
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={!meta.hasPrevPage}
                    onClick={() =>
                      updateParams({ page: String(meta.page - 1) })
                    }
                  >
                    Previous
                  </Button>
                  {Array.from({ length: meta.totalPages }).map((_, idx) => {
                    const pNum = idx + 1;
                    return (
                      <Button
                        key={pNum}
                        type="button"
                        variant={pNum === meta.page ? 'gold' : 'outline'}
                        size="sm"
                        onClick={() => updateParams({ page: String(pNum) })}
                      >
                        {pNum}
                      </Button>
                    );
                  })}
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={!meta.hasNextPage}
                    onClick={() =>
                      updateParams({ page: String(meta.page + 1) })
                    }
                  >
                    Next
                  </Button>
                </nav>
              ) : null}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
