'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { Search, User } from 'lucide-react';
import { AccountStatus, ENQUIRY_STATUS_DETAILS } from '@top-one/shared';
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
  AdminCustomerDetail,
  AdminCustomerItem,
  getAdminCustomerDetail,
  listAdminCustomers,
} from '@/lib/api/admin';
import { ApiClientError } from '@/lib/api/client';
import { formatIstTimestamp } from '@/lib/api/communications';

export default function AdminCustomersPage() {
  const [customers, setCustomers] = useState<AdminCustomerItem[]>([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | AccountStatus>('ALL');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [detail, setDetail] = useState<AdminCustomerDetail | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);

  const loadCustomers = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await listAdminCustomers({
        search: search.trim() || undefined,
        status: statusFilter === 'ALL' ? undefined : statusFilter,
        page,
        limit: 20,
      });
      setCustomers(res.items);
      setTotalPages(res.meta.totalPages);
      setTotal(res.meta.total);
    } catch (err) {
      setError(
        err instanceof ApiClientError
          ? err.message
          : 'Unable to load customer directory.',
      );
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter, page]);

  useEffect(() => {
    loadCustomers();
  }, [loadCustomers]);

  async function openCustomer(id: string) {
    setLoadingDetail(true);
    try {
      const res = await getAdminCustomerDetail(id);
      setDetail(res);
    } catch {
      setDetail(null);
    } finally {
      setLoadingDetail(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="border-b border-neutral-200 pb-5">
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-brand-gold">
          Customer Directory ({total})
        </p>
        <h1 className="mt-1 font-serif text-3xl font-semibold text-brand-black">
          Registered Customers
        </h1>
        <p className="mt-1 text-sm text-neutral-600">
          Inspect verified customer profiles, enquiries, scheduled site visits,
          and saved property shortlists.
        </p>
      </div>

      {/* Search & Status Filter */}
      <Card>
        <CardContent className="grid gap-3 p-4 sm:grid-cols-2">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-neutral-400" />
            <Input
              value={search}
              onChange={(e) => {
                setPage(1);
                setSearch(e.target.value);
              }}
              placeholder="Search name, phone, or email..."
              className="pl-9"
            />
          </div>

          <Select
            value={statusFilter}
            onValueChange={(v) => {
              setPage(1);
              setStatusFilter(v as 'ALL' | AccountStatus);
            }}
          >
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">All Account Statuses</SelectItem>
              {Object.values(AccountStatus).map((st) => (
                <SelectItem key={st} value={st}>
                  {st.replace(/_/g, ' ')}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </CardContent>
      </Card>

      {loading ? (
        <div className="space-y-3">
          {Array.from({ length: 4 }).map((_, i) => (
            <div
              key={i}
              className="h-24 animate-pulse rounded-lg border border-neutral-200 bg-white"
            />
          ))}
        </div>
      ) : error ? (
        <ErrorState
          title="Could not load customers"
          description={error}
          onRetry={loadCustomers}
        />
      ) : customers.length === 0 ? (
        <EmptyState
          title="No customers found"
          description="Registered customers will appear here once they verify their accounts."
        />
      ) : (
        <div className="space-y-3">
          {customers.map((cust) => (
            <Card key={cust.id}>
              <CardContent className="flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-center">
                <div className="flex items-start gap-3.5">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-brand-gold/30 bg-neutral-50 text-brand-gold">
                    <User className="h-4 w-4" />
                  </div>
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="font-serif text-xl font-semibold text-brand-black">
                        {cust.name}
                      </h2>
                      <Badge
                        variant={
                          cust.status === AccountStatus.ACTIVE
                            ? 'available'
                            : cust.status === AccountStatus.DELETED
                              ? 'closed'
                              : 'underOffer'
                        }
                      >
                        {cust.status}
                      </Badge>
                    </div>
                    <p className="mt-1 text-xs text-neutral-600">
                      {cust.email || 'No email'} · {cust.phone || 'No phone'} ·
                      Joined {formatIstTimestamp(cust.createdAt)} IST
                    </p>
                    <p className="mt-1 text-xs text-neutral-500">
                      {cust._count.enquiries} enquiries ·{' '}
                      {cust._count.siteVisits} site visits ·{' '}
                      {cust._count.savedProperties} saved ·{' '}
                      {cust._count.customerConversations} conversations
                    </p>
                  </div>
                </div>

                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={loadingDetail}
                  onClick={() => openCustomer(cust.id)}
                >
                  View Profile
                </Button>
              </CardContent>
            </Card>
          ))}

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

      {/* Safe Customer Detail Dialog */}
      <Dialog
        open={Boolean(detail)}
        onOpenChange={(open) => !open && setDetail(null)}
      >
        <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto">
          {detail ? (
            <>
              <DialogHeader>
                <DialogTitle>{detail.name}</DialogTitle>
                <DialogDescription>
                  Status: {detail.status} · Registered{' '}
                  {formatIstTimestamp(detail.createdAt)} IST
                </DialogDescription>
              </DialogHeader>

              <div className="space-y-5 text-sm">
                <div className="grid gap-3 rounded-md border border-neutral-200 bg-neutral-50 p-4 sm:grid-cols-2">
                  <div>
                    <p className="text-xs text-neutral-500">Email</p>
                    <p className="font-medium text-brand-black">
                      {detail.email || '—'}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-neutral-500">Phone</p>
                    <p className="font-medium text-brand-black">
                      {detail.phone || '—'}
                    </p>
                  </div>
                </div>

                <div>
                  <h3 className="text-xs font-semibold uppercase tracking-[0.12em] text-neutral-500">
                    Enquiries ({detail.enquiries.length})
                  </h3>
                  {detail.enquiries.length === 0 ? (
                    <p className="mt-1 text-xs text-neutral-500">
                      No enquiries submitted.
                    </p>
                  ) : (
                    <div className="mt-2 space-y-2">
                      {detail.enquiries.map((e) => (
                        <div
                          key={e.id}
                          className="flex items-center justify-between rounded border border-neutral-200 px-3 py-2 text-xs"
                        >
                          <div>
                            <span className="font-mono text-neutral-500">
                              {e.enquiryCode}
                            </span>{' '}
                            <span className="font-semibold text-brand-black">
                              {e.subject}
                            </span>
                          </div>
                          <Badge variant="gold">
                            {ENQUIRY_STATUS_DETAILS[e.status].label}
                          </Badge>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div>
                  <h3 className="text-xs font-semibold uppercase tracking-[0.12em] text-neutral-500">
                    Site Visits ({detail.siteVisits.length})
                  </h3>
                  {detail.siteVisits.length === 0 ? (
                    <p className="mt-1 text-xs text-neutral-500">
                      No site visits requested.
                    </p>
                  ) : (
                    <div className="mt-2 space-y-2">
                      {detail.siteVisits.map((v) => (
                        <div
                          key={v.id}
                          className="flex items-center justify-between rounded border border-neutral-200 px-3 py-2 text-xs"
                        >
                          <span>
                            {v.visitCode} — {v.property.title} (
                            {v.preferredTimeSlot})
                          </span>
                          <Badge variant="outline">
                            {v.status.replace(/_/g, ' ')}
                          </Badge>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div>
                  <h3 className="text-xs font-semibold uppercase tracking-[0.12em] text-neutral-500">
                    Saved Properties ({detail.savedProperties.length})
                  </h3>
                  {detail.savedProperties.length === 0 ? (
                    <p className="mt-1 text-xs text-neutral-500">
                      No saved properties.
                    </p>
                  ) : (
                    <div className="mt-2 flex flex-wrap gap-2">
                      {detail.savedProperties.map((s) => (
                        <Link
                          key={s.property.id}
                          href={`/properties/${s.property.slug}`}
                          target="_blank"
                          className="rounded border border-brand-gold/40 bg-brand-gold/5 px-2.5 py-1 text-xs font-medium text-brand-black hover:bg-brand-gold/15"
                        >
                          {s.property.propertyCode}: {s.property.title}
                        </Link>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </>
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  );
}

