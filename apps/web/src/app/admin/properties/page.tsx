'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import {
  Archive,
  Edit3,
  ExternalLink,
  Globe,
  GlobeLock,
  Loader2,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import {
  AvailabilityStatus,
  ListingType,
  PublicationStatus,
  formatArea,
  formatInrPrice,
} from '@top-one/shared';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { EmptyState, ErrorState } from '@/components/ui/state-views';
import {
  AdminPropertyRecord,
  archiveAdminProperty,
  deleteAdminProperty,
  listAdminProperties,
  publishAdminProperty,
  unpublishAdminProperty,
  updateAdminPropertyAvailability,
} from '@/lib/api/admin';
import { ApiClientError } from '@/lib/api/client';
import {
  fetchPropertyCategories,
  PublicPropertyCategory,
  resolveMediaUrl,
} from '@/lib/api/properties';

export default function AdminPropertiesPage() {
  const [properties, setProperties] = useState<AdminPropertyRecord[]>([]);
  const [categories, setCategories] = useState<PublicPropertyCategory[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  // Filters
  const [q, setQ] = useState('');
  const [category, setCategory] = useState('ALL');
  const [listingType, setListingType] = useState<'ALL' | ListingType>('ALL');
  const [pubStatus, setPubStatus] = useState<'ALL' | PublicationStatus>('ALL');
  const [availStatus, setAvailStatus] = useState<'ALL' | AvailabilityStatus>(
    'ALL',
  );
  const [locality, setLocality] = useState('');
  const [sort, setSort] = useState('newest');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);

  // Delete confirmation modal
  const [deleteTarget, setDeleteTarget] =
    useState<AdminPropertyRecord | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadProperties = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [res, cats] = await Promise.all([
        listAdminProperties({
          q: q.trim() || undefined,
          category: category === 'ALL' ? undefined : category,
          listingType: listingType === 'ALL' ? undefined : listingType,
          publicationStatus: pubStatus === 'ALL' ? undefined : pubStatus,
          availabilityStatus: availStatus === 'ALL' ? undefined : availStatus,
          locality: locality.trim() || undefined,
          sort,
          page,
          limit: 12,
        }),
        fetchPropertyCategories(),
      ]);
      setProperties(res.items);
      setTotalPages(res.meta.totalPages);
      setTotal(res.meta.total);
      setCategories(cats);
    } catch (err) {
      setError(
        err instanceof ApiClientError
          ? err.message
          : 'Unable to load properties.',
      );
    } finally {
      setLoading(false);
    }
  }, [q, category, listingType, pubStatus, availStatus, locality, sort, page]);

  useEffect(() => {
    loadProperties();
  }, [loadProperties]);

  async function handlePublishToggle(prop: AdminPropertyRecord) {
    setToastMsg(null);
    try {
      const updated =
        prop.publicationStatus === PublicationStatus.PUBLISHED
          ? await unpublishAdminProperty(prop.id)
          : await publishAdminProperty(prop.id);
      setProperties((prev) =>
        prev.map((p) => (p.id === updated.id ? updated : p)),
      );
      setToastMsg(
        updated.publicationStatus === PublicationStatus.PUBLISHED
          ? `${updated.title} is now live.`
          : `${updated.title} moved back to Draft.`,
      );
    } catch (err) {
      setToastMsg(
        err instanceof ApiClientError
          ? err.message
          : 'Unable to update publication status.',
      );
    }
  }

  async function handleArchive(prop: AdminPropertyRecord) {
    setToastMsg(null);
    try {
      const updated = await archiveAdminProperty(prop.id);
      setProperties((prev) =>
        prev.map((p) => (p.id === updated.id ? updated : p)),
      );
      setToastMsg(`${updated.title} archived.`);
    } catch (err) {
      setToastMsg(
        err instanceof ApiClientError ? err.message : 'Unable to archive.',
      );
    }
  }

  async function handleAvailabilityChange(
    propId: string,
    next: AvailabilityStatus,
  ) {
    setToastMsg(null);
    try {
      const updated = await updateAdminPropertyAvailability(propId, next);
      setProperties((prev) =>
        prev.map((p) => (p.id === updated.id ? updated : p)),
      );
      setToastMsg(`Availability updated to ${next.replace(/_/g, ' ')}.`);
    } catch (err) {
      setToastMsg(
        err instanceof ApiClientError
          ? err.message
          : 'Unable to update availability.',
      );
    }
  }

  async function handleConfirmDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await deleteAdminProperty(deleteTarget.id);
      setProperties((prev) => prev.filter((p) => p.id !== deleteTarget.id));
      setToastMsg(`${deleteTarget.title} archived and safely deleted.`);
      setDeleteTarget(null);
    } catch (err) {
      setToastMsg(
        err instanceof ApiClientError
          ? err.message
          : 'Unable to delete property.',
      );
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 border-b border-neutral-200 pb-5 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-brand-gold">
            Portfolio Inventory ({total})
          </p>
          <h1 className="mt-1 font-serif text-3xl font-semibold text-brand-black">
            Property Management
          </h1>
          <p className="mt-1 text-sm text-neutral-600">
            Create, edit, publish, archive, feature, and manage availability
            across all Ambala properties.
          </p>
        </div>

        <Button variant="gold" size="sm" asChild>
          <Link href="/admin/properties/new">
            <Plus className="h-4 w-4" />
            Add Property
          </Link>
        </Button>
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-neutral-400" />
            <Input
              value={q}
              onChange={(e) => {
                setPage(1);
                setQ(e.target.value);
              }}
              placeholder="Search title, code, sector..."
              className="pl-9"
            />
          </div>

          <Input
            value={locality}
            onChange={(e) => {
              setPage(1);
              setLocality(e.target.value);
            }}
            placeholder="Filter locality..."
          />

          <Select
            value={category}
            onValueChange={(v) => {
              setPage(1);
              setCategory(v);
            }}
          >
            <SelectTrigger>
              <SelectValue placeholder="All Categories" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">All Categories</SelectItem>
              {categories.map((c) => (
                <SelectItem key={c.id} value={c.slug}>
                  {c.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select
            value={listingType}
            onValueChange={(v) => {
              setPage(1);
              setListingType(v as 'ALL' | ListingType);
            }}
          >
            <SelectTrigger>
              <SelectValue placeholder="Transaction Type" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">All Transactions</SelectItem>
              <SelectItem value={ListingType.SALE}>For Sale</SelectItem>
              <SelectItem value={ListingType.RENT}>For Rent</SelectItem>
              <SelectItem value={ListingType.LEASE}>For Lease</SelectItem>
            </SelectContent>
          </Select>

          <Select
            value={pubStatus}
            onValueChange={(v) => {
              setPage(1);
              setPubStatus(v as 'ALL' | PublicationStatus);
            }}
          >
            <SelectTrigger>
              <SelectValue placeholder="Publication Status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">All Publication States</SelectItem>
              <SelectItem value={PublicationStatus.PUBLISHED}>
                Published
              </SelectItem>
              <SelectItem value={PublicationStatus.DRAFT}>Draft</SelectItem>
              <SelectItem value={PublicationStatus.ARCHIVED}>
                Archived
              </SelectItem>
            </SelectContent>
          </Select>

          <Select
            value={availStatus}
            onValueChange={(v) => {
              setPage(1);
              setAvailStatus(v as 'ALL' | AvailabilityStatus);
            }}
          >
            <SelectTrigger>
              <SelectValue placeholder="Availability" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">All Availability</SelectItem>
              {Object.values(AvailabilityStatus).map((st) => (
                <SelectItem key={st} value={st}>
                  {st.replace(/_/g, ' ')}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select value={sort} onValueChange={setSort}>
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="newest">Newest First</SelectItem>
              <SelectItem value="price-asc">Price: Low to High</SelectItem>
              <SelectItem value="price-desc">Price: High to Low</SelectItem>
              <SelectItem value="area-desc">Largest Area</SelectItem>
            </SelectContent>
          </Select>

          <Button
            type="button"
            variant="outline"
            onClick={() => {
              setQ('');
              setLocality('');
              setCategory('ALL');
              setListingType('ALL');
              setPubStatus('ALL');
              setAvailStatus('ALL');
              setSort('newest');
              setPage(1);
            }}
          >
            Reset Filters
          </Button>
        </CardContent>
      </Card>

      {toastMsg ? (
        <div className="rounded-md border border-brand-gold/40 bg-brand-gold/10 px-4 py-3 text-sm text-brand-black">
          {toastMsg}
        </div>
      ) : null}

      {loading ? (
        <div className="space-y-3">
          {Array.from({ length: 4 }).map((_, i) => (
            <div
              key={i}
              className="h-28 animate-pulse rounded-lg border border-neutral-200 bg-white"
            />
          ))}
        </div>
      ) : error ? (
        <ErrorState
          title="Could not load properties"
          description={error}
          onRetry={loadProperties}
        />
      ) : properties.length === 0 ? (
        <EmptyState
          title="No matching listings"
          description="Try adjusting your filters or create a new property listing."
        />
      ) : (
        <div className="space-y-4">
          {properties.map((prop) => {
            const cover = prop.media[0]?.url || '/images/hero-villa.jpg';
            return (
              <Card key={prop.id}>
                <CardContent className="flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:p-5">
                  <div className="relative h-24 w-full shrink-0 overflow-hidden rounded-md bg-neutral-100 sm:w-36">
                    <Image
                      src={resolveMediaUrl(cover)}
                      alt={prop.title}
                      fill
                      sizes="150px"
                      className="object-cover"
                    />
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs text-neutral-500">
                        {prop.propertyCode}
                      </span>
                      <Badge
                        variant={
                          prop.publicationStatus === PublicationStatus.PUBLISHED
                            ? 'available'
                            : prop.publicationStatus === PublicationStatus.DRAFT
                              ? 'underOffer'
                              : 'closed'
                        }
                      >
                        {prop.publicationStatus}
                      </Badge>
                      <Badge variant="gold">{prop.listingType}</Badge>
                      {prop.isFeatured ? (
                        <Badge variant="champagne">Featured</Badge>
                      ) : null}
                    </div>

                    <h2 className="mt-1.5 truncate font-serif text-xl font-semibold text-brand-black">
                      {prop.title}
                    </h2>
                    <p className="mt-0.5 text-xs text-neutral-600">
                      {prop.category.name} · {prop.locality}, {prop.city} ·{' '}
                      {formatArea(prop.areaValue, prop.areaUnit)} ·{' '}
                      {prop.price !== null
                        ? formatInrPrice(prop.price)
                        : 'No price set'}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 sm:justify-end">
                    <Select
                      value={prop.availabilityStatus}
                      onValueChange={(v) =>
                        handleAvailabilityChange(
                          prop.id,
                          v as AvailabilityStatus,
                        )
                      }
                    >
                      <SelectTrigger className="h-9 w-36 text-xs">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {Object.values(AvailabilityStatus).map((st) => (
                          <SelectItem key={st} value={st}>
                            {st.replace(/_/g, ' ')}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>

                    {prop.publicationStatus === PublicationStatus.PUBLISHED ? (
                      <Button variant="outline" size="sm" asChild>
                        <Link
                          href={`/properties/${prop.slug}`}
                          target="_blank"
                          title="Preview public listing"
                        >
                          <ExternalLink className="h-3.5 w-3.5" />
                        </Link>
                      </Button>
                    ) : null}

                    <Button variant="outline" size="sm" asChild>
                      <Link href={`/admin/properties/${prop.id}/edit`}>
                        <Edit3 className="h-3.5 w-3.5" />
                        Edit
                      </Link>
                    </Button>

                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => handlePublishToggle(prop)}
                    >
                      {prop.publicationStatus === PublicationStatus.PUBLISHED ? (
                        <>
                          <GlobeLock className="h-3.5 w-3.5" />
                          Unpublish
                        </>
                      ) : (
                        <>
                          <Globe className="h-3.5 w-3.5 text-brand-gold" />
                          Publish
                        </>
                      )}
                    </Button>

                    {prop.publicationStatus !== PublicationStatus.ARCHIVED ? (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => handleArchive(prop)}
                        title="Archive listing"
                        className="border border-neutral-200"
                      >
                        <Archive className="h-3.5 w-3.5" />
                      </Button>
                    ) : null}

                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => setDeleteTarget(prop)}
                      title="Delete listing"
                      className="border border-red-200 text-red-700 hover:bg-red-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </CardContent>
              </Card>
            );
          })}

          {totalPages > 1 ? (
            <div className="flex items-center justify-between pt-2">
              <span className="text-xs text-neutral-500">
                Page {page} of {totalPages}
              </span>
              <div className="flex gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => p - 1)}
                >
                  Previous
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={page >= totalPages}
                  onClick={() => setPage((p) => p + 1)}
                >
                  Next
                </Button>
              </div>
            </div>
          ) : null}
        </div>
      )}

      {/* Safe Delete Confirmation Dialog */}
      <Dialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Archive & Delete Property?</DialogTitle>
            <DialogDescription>
              This safely archives and soft-deletes{' '}
              <span className="font-semibold text-brand-black">
                {deleteTarget?.title}
              </span>{' '}
              from public and admin active listings while preserving historical
              enquiries and audit logs.
            </DialogDescription>
          </DialogHeader>
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setDeleteTarget(null)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              disabled={deleting}
              onClick={handleConfirmDelete}
              className="bg-red-700 text-white hover:bg-red-800"
            >
              {deleting ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : null}
              Confirm Delete
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

