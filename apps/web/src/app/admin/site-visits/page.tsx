'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { Calendar, Clock, ExternalLink, Loader2 } from 'lucide-react';
import { SiteVisitStatus } from '@top-one/shared';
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
import { FormField } from '@/components/ui/form-field';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { EmptyState, ErrorState } from '@/components/ui/state-views';
import { Textarea } from '@/components/ui/textarea';
import {
  AdminSiteVisitItem,
  listAdminSiteVisits,
  updateAdminSiteVisit,
} from '@/lib/api/admin';
import { ApiClientError } from '@/lib/api/client';
import { formatIstTimestamp } from '@/lib/api/communications';

function toLocalDateTimeInput(iso?: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const offset = d.getTimezoneOffset() * 60 * 1000;
  return new Date(d.getTime() - offset).toISOString().slice(0, 16);
}

export default function AdminSiteVisitsPage() {
  const [visits, setVisits] = useState<AdminSiteVisitItem[]>([]);
  const [statusFilter, setStatusFilter] = useState<'ALL' | SiteVisitStatus>(
    'ALL',
  );
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  // Action modal
  const [selected, setSelected] = useState<AdminSiteVisitItem | null>(null);
  const [nextStatus, setNextStatus] = useState<SiteVisitStatus>(
    SiteVisitStatus.CONFIRMED,
  );
  const [scheduledLocal, setScheduledLocal] = useState('');
  const [ownerResponse, setOwnerResponse] = useState('');
  const [saving, setSaving] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);

  const loadVisits = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await listAdminSiteVisits({
        status: statusFilter === 'ALL' ? undefined : statusFilter,
        limit: 40,
      });
      setVisits(res.items);
    } catch (err) {
      setError(
        err instanceof ApiClientError
          ? err.message
          : 'Unable to load site visit appointments.',
      );
    } finally {
      setLoading(false);
    }
  }, [statusFilter]);

  useEffect(() => {
    loadVisits();
  }, [loadVisits]);

  function openManageModal(
    visit: AdminSiteVisitItem,
    defaultStatus?: SiteVisitStatus,
  ) {
    setSelected(visit);
    setNextStatus(defaultStatus || visit.status);
    setScheduledLocal(
      toLocalDateTimeInput(visit.scheduledAt || visit.preferredDate),
    );
    setOwnerResponse(visit.ownerResponse || '');
    setModalError(null);
  }

  async function handleSubmitUpdate(e: React.FormEvent) {
    e.preventDefault();
    if (!selected) return;
    setModalError(null);
    setToast(null);

    let scheduledAtIso: string | undefined;
    if (
      nextStatus === SiteVisitStatus.CONFIRMED ||
      nextStatus === SiteVisitStatus.RESCHEDULE_REQUESTED
    ) {
      if (!scheduledLocal) {
        setModalError(
          'Please select an appointment date and time (Asia/Kolkata IST).',
        );
        return;
      }
      const parsed = new Date(scheduledLocal);
      if (Number.isNaN(parsed.getTime())) {
        setModalError('Invalid date/time.');
        return;
      }
      scheduledAtIso = parsed.toISOString();
    }

    setSaving(true);
    try {
      const updated = await updateAdminSiteVisit(selected.id, {
        status: nextStatus,
        scheduledAt: scheduledAtIso,
        ownerResponse: ownerResponse.trim() || undefined,
      });
      setVisits((prev) =>
        prev.map((v) => (v.id === updated.id ? updated : v)),
      );
      setToast(
        `Visit ${updated.visitCode} updated to ${updated.status.replace(/_/g, ' ')} and customer notified.`,
      );
      setSelected(null);
    } catch (err) {
      setModalError(
        err instanceof ApiClientError
          ? err.message
          : 'Unable to update site visit.',
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="border-b border-neutral-200 pb-5">
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-brand-gold">
          Appointment Schedule (Asia/Kolkata IST)
        </p>
        <h1 className="mt-1 font-serif text-3xl font-semibold text-brand-black">
          Site Visit Management
        </h1>
        <p className="mt-1 text-sm text-neutral-600">
          Confirm property viewings, propose new times, mark completed visits,
          and avoid overlapping bookings.
        </p>
      </div>

      {/* Status Filter Pills */}
      <div className="flex flex-wrap gap-2">
        {(['ALL', ...Object.values(SiteVisitStatus)] as const).map((st) => (
          <button
            key={st}
            type="button"
            onClick={() => setStatusFilter(st)}
            className={`rounded-md border px-3 py-1.5 text-xs font-medium transition-colors ${
              statusFilter === st
                ? 'border-brand-black bg-brand-black text-brand-champagne'
                : 'border-neutral-200 bg-white text-neutral-700 hover:border-brand-gold/50'
            }`}
          >
            {st === 'ALL' ? 'All Appointments' : st.replace(/_/g, ' ')}
          </button>
        ))}
      </div>

      {toast ? (
        <div className="rounded-md border border-brand-gold/40 bg-brand-gold/10 px-4 py-3 text-sm text-brand-black">
          {toast}
        </div>
      ) : null}

      {loading ? (
        <div className="space-y-3">
          {Array.from({ length: 4 }).map((_, i) => (
            <div
              key={i}
              className="h-32 animate-pulse rounded-lg border border-neutral-200 bg-white"
            />
          ))}
        </div>
      ) : error ? (
        <ErrorState
          title="Could not load site visits"
          description={error}
          onRetry={loadVisits}
        />
      ) : visits.length === 0 ? (
        <EmptyState
          title="No site visit requests found"
          description="Customer visit requests from property pages will appear here."
        />
      ) : (
        <div className="space-y-4">
          {visits.map((visit) => (
            <Card key={visit.id}>
              <CardContent className="flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-start">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs text-neutral-500">
                      {visit.visitCode}
                    </span>
                    <Badge
                      variant={
                        visit.status === SiteVisitStatus.CONFIRMED
                          ? 'available'
                          : visit.status === SiteVisitStatus.REQUESTED ||
                              visit.status === SiteVisitStatus.RESCHEDULE_REQUESTED
                            ? 'underOffer'
                            : 'closed'
                      }
                    >
                      {visit.status.replace(/_/g, ' ')}
                    </Badge>
                  </div>

                  <Link
                    href={`/properties/${visit.property.slug}`}
                    target="_blank"
                    className="mt-2 inline-flex items-center gap-1.5 font-serif text-xl font-semibold text-brand-black hover:text-brand-gold"
                  >
                    {visit.property.title}
                    <ExternalLink className="h-3.5 w-3.5" />
                  </Link>

                  <p className="mt-1 text-xs text-neutral-700">
                    Customer:{' '}
                    <span className="font-semibold">{visit.customer.name}</span>{' '}
                    · {visit.customer.phone || visit.customer.email}
                  </p>

                  <div className="mt-2.5 flex flex-wrap gap-4 text-xs text-neutral-600">
                    <span className="inline-flex items-center gap-1.5">
                      <Calendar className="h-3.5 w-3.5 text-brand-gold" />
                      {visit.scheduledAt
                        ? `Scheduled: ${formatIstTimestamp(visit.scheduledAt)} IST`
                        : `Requested: ${formatIstTimestamp(visit.preferredDate)} IST`}
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <Clock className="h-3.5 w-3.5 text-brand-gold" />
                      {visit.preferredTimeSlot}
                    </span>
                  </div>

                  {visit.customerMessage ? (
                    <p className="mt-2 text-xs text-neutral-600">
                      Customer note: {visit.customerMessage}
                    </p>
                  ) : null}
                </div>

                <div className="flex shrink-0 flex-wrap gap-2 sm:flex-col">
                  {visit.status === SiteVisitStatus.REQUESTED ||
                  visit.status === SiteVisitStatus.RESCHEDULE_REQUESTED ? (
                    <Button
                      type="button"
                      variant="gold"
                      size="sm"
                      onClick={() =>
                        openManageModal(visit, SiteVisitStatus.CONFIRMED)
                      }
                    >
                      Confirm Slot
                    </Button>
                  ) : null}
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => openManageModal(visit)}
                  >
                    Manage Appointment
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Manage Appointment Modal */}
      <Dialog
        open={Boolean(selected)}
        onOpenChange={(open) => !open && setSelected(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Manage Site Visit ({selected?.visitCode})</DialogTitle>
            <DialogDescription>
              {selected?.property.title} — {selected?.customer.name}. Confirming
              automatically checks for ±30 minute scheduling conflicts.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSubmitUpdate} className="space-y-4">
            {modalError ? (
              <div
                role="alert"
                className="rounded-md border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-800"
              >
                {modalError}
              </div>
            ) : null}

            <FormField id="visit-status" label="Appointment Status" required>
              <Select
                value={nextStatus}
                onValueChange={(v) => setNextStatus(v as SiteVisitStatus)}
              >
                <SelectTrigger id="visit-status">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {Object.values(SiteVisitStatus).map((st) => (
                    <SelectItem key={st} value={st}>
                      {st.replace(/_/g, ' ')}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </FormField>

            <FormField
              id="visit-scheduled-at"
              label="Confirmed / Proposed Date & Time (IST)"
            >
              <Input
                id="visit-scheduled-at"
                type="datetime-local"
                value={scheduledLocal}
                onChange={(e) => setScheduledLocal(e.target.value)}
              />
            </FormField>

            <FormField id="visit-owner-response" label="Note for Customer">
              <Textarea
                id="visit-owner-response"
                rows={3}
                value={ownerResponse}
                onChange={(e) => setOwnerResponse(e.target.value)}
                placeholder="Confirmation instructions, gate landmark, or alternative time..."
              />
            </FormField>

            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setSelected(null)}
              >
                Close
              </Button>
              <Button type="submit" variant="gold" disabled={saving}>
                {saving ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : null}
                Save & Notify Customer
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}

