'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { Calendar, Clock, ExternalLink, Loader2, XCircle } from 'lucide-react';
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
import { ApiClientError } from '@/lib/api/client';
import {
  cancelMySiteVisit,
  formatIstTimestamp,
  listMySiteVisits,
  requestSiteVisitReschedule,
  SiteVisitItem,
} from '@/lib/api/communications';

const TIME_SLOTS = [
  '10:00 AM - 11:30 AM',
  '11:30 AM - 01:00 PM',
  '02:30 PM - 04:00 PM',
  '04:00 PM - 05:30 PM',
];

const STATUS_BADGES: Record<
  SiteVisitStatus,
  { label: string; variant: 'available' | 'underOffer' | 'closed' | 'gold' }
> = {
  [SiteVisitStatus.REQUESTED]: { label: 'Requested', variant: 'underOffer' },
  [SiteVisitStatus.CONFIRMED]: { label: 'Confirmed', variant: 'available' },
  [SiteVisitStatus.RESCHEDULE_REQUESTED]: {
    label: 'Reschedule Requested',
    variant: 'gold',
  },
  [SiteVisitStatus.COMPLETED]: { label: 'Completed', variant: 'closed' },
  [SiteVisitStatus.CANCELLED]: { label: 'Cancelled', variant: 'closed' },
};

function getMinFutureLocalDateTime(): string {
  const min = new Date(Date.now() + 30 * 60 * 1000);
  const offsetMs = min.getTimezoneOffset() * 60 * 1000;
  return new Date(min.getTime() - offsetMs).toISOString().slice(0, 16);
}

export default function CustomerSiteVisitsPage() {
  const [visits, setVisits] = useState<SiteVisitItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [cancellingId, setCancellingId] = useState<string | null>(null);

  // Reschedule modal state
  const [rescheduleTarget, setRescheduleTarget] =
    useState<SiteVisitItem | null>(null);
  const [newDate, setNewDate] = useState('');
  const [newSlot, setNewSlot] = useState(TIME_SLOTS[0]);
  const [newMessage, setNewMessage] = useState('');
  const [rescheduleError, setRescheduleError] = useState<string | null>(null);
  const [rescheduling, setRescheduling] = useState(false);

  const loadVisits = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await listMySiteVisits({ limit: 30 });
      setVisits(res.items);
    } catch (err) {
      setError(
        err instanceof ApiClientError
          ? err.message
          : 'Unable to load site visit requests.',
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadVisits();
  }, [loadVisits]);

  async function handleCancelVisit(visit: SiteVisitItem) {
    setCancellingId(visit.id);
    setFeedback(null);
    try {
      const updated = await cancelMySiteVisit(visit.id);
      setVisits((prev) =>
        prev.map((item) => (item.id === updated.id ? updated : item)),
      );
      setFeedback(`Site visit ${updated.visitCode} has been cancelled.`);
    } catch (err) {
      setFeedback(
        err instanceof ApiClientError
          ? err.message
          : 'Unable to cancel this site visit.',
      );
    } finally {
      setCancellingId(null);
    }
  }

  function openReschedule(visit: SiteVisitItem) {
    setRescheduleTarget(visit);
    setNewDate('');
    setNewSlot(visit.preferredTimeSlot || TIME_SLOTS[0]);
    setNewMessage('');
    setRescheduleError(null);
  }

  async function handleRescheduleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!rescheduleTarget) return;

    setRescheduleError(null);
    if (!newDate) {
      setRescheduleError('Please choose a preferred future date and time.');
      return;
    }

    const parsed = new Date(newDate);
    if (Number.isNaN(parsed.getTime()) || parsed <= new Date()) {
      setRescheduleError('Reschedule date and time must be in the future.');
      return;
    }

    setRescheduling(true);
    try {
      const updated = await requestSiteVisitReschedule(rescheduleTarget.id, {
        preferredDate: parsed.toISOString(),
        preferredTimeSlot: newSlot,
        customerMessage: newMessage.trim() || undefined,
      });
      setVisits((prev) =>
        prev.map((item) => (item.id === updated.id ? updated : item)),
      );
      setFeedback(
        `Reschedule request sent for visit ${updated.visitCode}. Our consultant will confirm shortly.`,
      );
      setRescheduleTarget(null);
    } catch (err) {
      setRescheduleError(
        err instanceof ApiClientError
          ? err.message
          : 'Unable to submit reschedule request.',
      );
    } finally {
      setRescheduling(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 border-b border-neutral-200 pb-5 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-brand-gold">
            Appointments (Asia/Kolkata IST)
          </p>
          <h1 className="mt-1 font-serif text-3xl font-semibold text-brand-black">
            Site Visits
          </h1>
          <p className="mt-1 text-sm text-neutral-600">
            Track requested and confirmed viewings, reschedule appointments, or
            cancel upcoming visits.
          </p>
        </div>

        <Button variant="gold" size="sm" asChild>
          <Link href="/properties">Browse Listings to Schedule</Link>
        </Button>
      </div>

      {feedback ? (
        <div className="rounded-md border border-brand-gold/40 bg-brand-gold/10 px-4 py-3 text-sm text-brand-black">
          {feedback}
        </div>
      ) : null}

      {loading ? (
        <div className="space-y-4">
          {Array.from({ length: 3 }).map((_, idx) => (
            <div
              key={idx}
              className="h-36 animate-pulse rounded-lg border border-neutral-200 bg-white"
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
          title="No site visit requests yet"
          description="Open any published property and select 'Schedule a Site Visit' to book a viewing with our consultant."
        />
      ) : (
        <div className="space-y-4">
          {visits.map((visit) => {
            const badge = STATUS_BADGES[visit.status];
            const canModify =
              visit.status !== SiteVisitStatus.COMPLETED &&
              visit.status !== SiteVisitStatus.CANCELLED;
            const locationLabel =
              visit.property.showExactLocation === false
                ? visit.property.approximateAreaLabel ||
                  `${visit.property.locality || ''}, ${visit.property.city || ''}`
                : [visit.property.locality, visit.property.city]
                    .filter(Boolean)
                    .join(', ');

            return (
              <Card key={visit.id}>
                <CardContent className="p-5 sm:p-6">
                  <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2.5">
                        <span className="font-mono text-xs text-neutral-500">
                          {visit.visitCode}
                        </span>
                        <Badge variant={badge.variant}>{badge.label}</Badge>
                      </div>

                      <Link
                        href={`/properties/${visit.property.slug}`}
                        className="mt-2 inline-flex items-center gap-1.5 font-serif text-xl font-semibold text-brand-black hover:text-brand-gold"
                      >
                        <span>{visit.property.title}</span>
                        <ExternalLink className="h-3.5 w-3.5" />
                      </Link>
                      {locationLabel ? (
                        <p className="mt-0.5 text-xs text-neutral-500">
                          {locationLabel}
                        </p>
                      ) : null}

                      <div className="mt-3 flex flex-wrap gap-4 text-xs text-neutral-700">
                        <span className="inline-flex items-center gap-1.5">
                          <Calendar className="h-3.5 w-3.5 text-brand-gold" />
                          {visit.scheduledAt
                            ? `Confirmed: ${formatIstTimestamp(visit.scheduledAt)} IST`
                            : `Preferred: ${formatIstTimestamp(visit.preferredDate)} IST`}
                        </span>
                        <span className="inline-flex items-center gap-1.5">
                          <Clock className="h-3.5 w-3.5 text-brand-gold" />
                          {visit.preferredTimeSlot}
                        </span>
                      </div>

                      {visit.customerMessage ? (
                        <p className="mt-2 text-xs text-neutral-600">
                          Your note: {visit.customerMessage}
                        </p>
                      ) : null}

                      {visit.ownerResponse ? (
                        <div className="mt-3 rounded-md border border-brand-gold/30 bg-brand-gold/5 px-3.5 py-2.5 text-xs text-brand-black">
                          <span className="font-semibold">
                            Consultant Update:{' '}
                          </span>
                          {visit.ownerResponse}
                        </div>
                      ) : null}
                    </div>

                    {canModify ? (
                      <div className="flex shrink-0 flex-wrap gap-2 sm:flex-col">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => openReschedule(visit)}
                        >
                          Request Reschedule
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          disabled={cancellingId === visit.id}
                          onClick={() => handleCancelVisit(visit)}
                          className="border border-red-200 text-red-700 hover:bg-red-50"
                        >
                          {cancellingId === visit.id ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <XCircle className="h-3.5 w-3.5" />
                          )}
                          Cancel Visit
                        </Button>
                      </div>
                    ) : null}
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* Reschedule Dialog */}
      <Dialog
        open={Boolean(rescheduleTarget)}
        onOpenChange={(open) => !open && setRescheduleTarget(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Request Reschedule</DialogTitle>
            <DialogDescription>
              Propose a new date and time slot (Asia/Kolkata IST) for{' '}
              {rescheduleTarget?.property.title}.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleRescheduleSubmit} className="space-y-4">
            {rescheduleError ? (
              <div
                role="alert"
                className="rounded-md border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-800"
              >
                {rescheduleError}
              </div>
            ) : null}

            <FormField id="reschedule-date" label="New Preferred Date & Time (IST)" required>
              <Input
                id="reschedule-date"
                type="datetime-local"
                min={getMinFutureLocalDateTime()}
                value={newDate}
                onChange={(e) => setNewDate(e.target.value)}
                required
              />
            </FormField>

            <FormField id="reschedule-slot" label="Preferred Time Slot" required>
              <Select value={newSlot} onValueChange={setNewSlot}>
                <SelectTrigger id="reschedule-slot">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {TIME_SLOTS.map((slot) => (
                    <SelectItem key={slot} value={slot}>
                      {slot}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </FormField>

            <FormField id="reschedule-note" label="Note for Consultant">
              <Textarea
                id="reschedule-note"
                rows={3}
                value={newMessage}
                onChange={(e) => setNewMessage(e.target.value)}
                placeholder="Reason for rescheduling or preferred convenience window..."
              />
            </FormField>

            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setRescheduleTarget(null)}
              >
                Close
              </Button>
              <Button type="submit" variant="gold" disabled={rescheduling}>
                {rescheduling ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : null}
                Submit Reschedule Request
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
