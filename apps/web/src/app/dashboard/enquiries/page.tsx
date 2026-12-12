'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  ExternalLink,
  Loader2,
  MessageSquare,
  XCircle,
} from 'lucide-react';
import { ENQUIRY_STATUS_DETAILS, EnquiryStatus } from '@top-one/shared';
import { MessagingCenter } from '@/components/messaging/MessagingCenter';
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
import { EmptyState, ErrorState } from '@/components/ui/state-views';
import { ApiClientError } from '@/lib/api/client';
import {
  cancelMyEnquiry,
  CustomerEnquiryItem,
  formatIstTimestamp,
  getOrCreateConversation,
  listMyEnquiries,
} from '@/lib/api/communications';

const PROGRESSION_STEPS: EnquiryStatus[] = [
  EnquiryStatus.SUBMITTED,
  EnquiryStatus.UNDER_REVIEW,
  EnquiryStatus.CONTACTED,
  EnquiryStatus.SITE_VISIT_SCHEDULED,
  EnquiryStatus.NEGOTIATION,
  EnquiryStatus.CLOSED,
];

function statusBadgeVariant(
  status: EnquiryStatus,
): 'available' | 'underOffer' | 'closed' | 'gold' {
  switch (status) {
    case EnquiryStatus.SUBMITTED:
    case EnquiryStatus.UNDER_REVIEW:
      return 'underOffer';
    case EnquiryStatus.CONTACTED:
    case EnquiryStatus.SITE_VISIT_SCHEDULED:
    case EnquiryStatus.NEGOTIATION:
      return 'gold';
    case EnquiryStatus.CLOSED:
      return 'available';
    case EnquiryStatus.CANCELLED:
    default:
      return 'closed';
  }
}

export default function CustomerEnquiriesPage() {
  const [enquiries, setEnquiries] = useState<CustomerEnquiryItem[]>([]);
  const [statusFilter, setStatusFilter] = useState<'ALL' | EnquiryStatus>('ALL');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<CustomerEnquiryItem | null>(null);
  const [cancellingId, setCancellingId] = useState<string | null>(null);
  const [actionMessage, setActionMessage] = useState<string | null>(null);
  const [chatConvId, setChatConvId] = useState<string | null>(null);
  const [chatOpen, setChatOpen] = useState(false);

  const loadEnquiries = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await listMyEnquiries({
        status: statusFilter === 'ALL' ? undefined : statusFilter,
        limit: 30,
      });
      setEnquiries(res.items);
    } catch (err) {
      setError(
        err instanceof ApiClientError
          ? err.message
          : 'Unable to load your enquiries.',
      );
    } finally {
      setLoading(false);
    }
  }, [statusFilter]);

  useEffect(() => {
    loadEnquiries();
  }, [loadEnquiries]);

  async function handleCancel(enquiry: CustomerEnquiryItem) {
    setCancellingId(enquiry.id);
    setActionMessage(null);
    try {
      const updated = await cancelMyEnquiry(enquiry.id);
      setEnquiries((prev) =>
        prev.map((item) => (item.id === updated.id ? updated : item)),
      );
      if (selected?.id === updated.id) {
        setSelected(updated);
      }
      setActionMessage(`Enquiry ${updated.enquiryCode} has been cancelled.`);
    } catch (err) {
      setActionMessage(
        err instanceof ApiClientError
          ? err.message
          : 'Unable to cancel this enquiry.',
      );
    } finally {
      setCancellingId(null);
    }
  }

  async function handleMessageFromEnquiry(enquiry: CustomerEnquiryItem) {
    try {
      const conv = await getOrCreateConversation({
        enquiryId: enquiry.id,
        propertyId: enquiry.propertyId ?? undefined,
      });
      setChatConvId(conv.id);
      setChatOpen(true);
    } catch (err) {
      setActionMessage(
        err instanceof ApiClientError
          ? err.message
          : 'Unable to open messaging thread.',
      );
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 border-b border-neutral-200 pb-5 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-brand-gold">
            Enquiry Tracker
          </p>
          <h1 className="mt-1 font-serif text-3xl font-semibold text-brand-black">
            My Enquiries
          </h1>
          <p className="mt-1 text-sm text-neutral-600">
            Follow status progression and consultant responses across every
            submitted property or general enquiry.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" asChild>
            <Link href="/properties">Browse Listings</Link>
          </Button>
          <Button variant="gold" size="sm" asChild>
            <Link href="/contact">New General Enquiry</Link>
          </Button>
        </div>
      </div>

      {/* Status Filter Pills */}
      <div className="flex flex-wrap gap-2">
        {(['ALL', ...Object.values(EnquiryStatus)] as const).map((status) => (
          <button
            key={status}
            type="button"
            onClick={() => setStatusFilter(status)}
            className={`rounded-md border px-3 py-1.5 text-xs font-medium transition-colors ${
              statusFilter === status
                ? 'border-brand-black bg-brand-black text-brand-champagne'
                : 'border-neutral-200 bg-white text-neutral-700 hover:border-brand-gold/50'
            }`}
          >
            {status === 'ALL' ? 'All Enquiries' : ENQUIRY_STATUS_DETAILS[status].label}
          </button>
        ))}
      </div>

      {actionMessage ? (
        <div className="rounded-md border border-brand-gold/40 bg-brand-gold/10 px-4 py-3 text-sm text-brand-black">
          {actionMessage}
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
          title="Could not load enquiries"
          description={error}
          onRetry={loadEnquiries}
        />
      ) : enquiries.length === 0 ? (
        <EmptyState
          title="No enquiries matching this filter"
          description="Submit an enquiry from any property page or our contact page to track progress here."
          actionLabel={statusFilter !== 'ALL' ? 'Show All Enquiries' : undefined}
          onAction={
            statusFilter !== 'ALL' ? () => setStatusFilter('ALL') : undefined
          }
        />
      ) : (
        <div className="space-y-4">
          {enquiries.map((enquiry) => {
            const meta = ENQUIRY_STATUS_DETAILS[enquiry.status];
            const canCancel =
              enquiry.status !== EnquiryStatus.CLOSED &&
              enquiry.status !== EnquiryStatus.CANCELLED;

            return (
              <Card key={enquiry.id}>
                <CardContent className="p-5 sm:p-6">
                  <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2.5">
                        <span className="font-mono text-xs text-neutral-500">
                          {enquiry.enquiryCode}
                        </span>
                        <Badge variant={statusBadgeVariant(enquiry.status)}>
                          {meta.label}
                        </Badge>
                        <span className="text-xs text-neutral-500">
                          {formatIstTimestamp(enquiry.createdAt)} IST
                        </span>
                      </div>

                      <h2 className="mt-2 font-serif text-xl font-semibold text-brand-black">
                        {enquiry.subject}
                      </h2>

                      {enquiry.property ? (
                        <Link
                          href={`/properties/${enquiry.property.slug}`}
                          className="mt-1 inline-flex items-center gap-1.5 text-xs font-medium text-brand-gold hover:underline"
                        >
                          <span>
                            {enquiry.property.title} ({enquiry.property.location})
                          </span>
                          <ExternalLink className="h-3 w-3" />
                        </Link>
                      ) : null}

                      <p className="mt-2 line-clamp-2 text-sm text-neutral-600">
                        {enquiry.message}
                      </p>

                      <p className="mt-2 text-xs text-neutral-500">
                        {meta.customerMessage}
                      </p>

                      {enquiry.ownerResponse ? (
                        <div className="mt-3 rounded-md border border-brand-gold/30 bg-brand-gold/5 px-3.5 py-2.5 text-xs text-brand-black">
                          <span className="font-semibold">
                            Consultant Response:{' '}
                          </span>
                          {enquiry.ownerResponse}
                        </div>
                      ) : null}
                    </div>

                    <div className="flex shrink-0 flex-wrap gap-2 sm:flex-col">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => setSelected(enquiry)}
                      >
                        View Details
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="border border-neutral-200"
                        onClick={() => handleMessageFromEnquiry(enquiry)}
                      >
                        <MessageSquare className="h-3.5 w-3.5 text-brand-gold" />
                        Message
                      </Button>
                      {canCancel ? (
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          disabled={cancellingId === enquiry.id}
                          onClick={() => handleCancel(enquiry)}
                          className="border border-red-200 text-red-700 hover:bg-red-50"
                        >
                          {cancellingId === enquiry.id ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <XCircle className="h-3.5 w-3.5" />
                          )}
                          Cancel
                        </Button>
                      ) : null}
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* Detail Modal */}
      <Dialog
        open={Boolean(selected)}
        onOpenChange={(open) => !open && setSelected(null)}
      >
        <DialogContent className="max-w-2xl">
          {selected ? (
            <>
              <DialogHeader>
                <DialogTitle>{selected.subject}</DialogTitle>
                <DialogDescription>
                  Reference {selected.enquiryCode} · Submitted{' '}
                  {formatIstTimestamp(selected.createdAt)} IST
                </DialogDescription>
              </DialogHeader>

              <div className="space-y-5">
                {selected.status === EnquiryStatus.CANCELLED ? (
                  <div className="rounded-md border border-neutral-200 bg-neutral-100 px-4 py-3 text-xs text-neutral-700">
                    This enquiry was cancelled. You can submit a fresh enquiry
                    whenever you wish.
                  </div>
                ) : (
                  <div>
                    <p className="mb-2 text-xs font-semibold uppercase tracking-[0.12em] text-neutral-500">
                      Status Progression
                    </p>
                    <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                      {PROGRESSION_STEPS.map((step) => {
                        const stepMeta = ENQUIRY_STATUS_DETAILS[step];
                        const currentOrder =
                          ENQUIRY_STATUS_DETAILS[selected.status].stepOrder;
                        const reached = stepMeta.stepOrder <= currentOrder;
                        return (
                          <div
                            key={step}
                            className={`flex items-center gap-2 rounded-md border px-2.5 py-2 text-xs ${
                              reached
                                ? 'border-brand-gold bg-brand-gold/10 font-semibold text-brand-black'
                                : 'border-neutral-200 bg-white text-neutral-400'
                            }`}
                          >
                            <CheckCircle2
                              className={`h-3.5 w-3.5 shrink-0 ${
                                reached ? 'text-brand-gold' : 'text-neutral-300'
                              }`}
                            />
                            <span className="truncate">{stepMeta.label}</span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                <div className="rounded-md border border-neutral-200 bg-neutral-50 p-4 text-sm">
                  <p className="text-xs font-semibold uppercase tracking-[0.1em] text-neutral-500">
                    Your Message
                  </p>
                  <p className="mt-1.5 whitespace-pre-line text-neutral-700">
                    {selected.message}
                  </p>
                  <div className="mt-3 flex flex-wrap gap-4 border-t border-neutral-200 pt-3 text-xs text-neutral-500">
                    <span>
                      Preferred Contact: {selected.preferredContactMethod}
                    </span>
                    {selected.contactPhone ? (
                      <span>Phone: {selected.contactPhone}</span>
                    ) : null}
                    {selected.contactEmail ? (
                      <span>Email: {selected.contactEmail}</span>
                    ) : null}
                  </div>
                </div>

                {selected.ownerResponse ? (
                  <div className="rounded-md border border-brand-gold/35 bg-brand-gold/10 p-4 text-sm text-brand-black">
                    <p className="text-xs font-semibold uppercase tracking-[0.1em] text-brand-gold">
                      Consultant Update
                    </p>
                    <p className="mt-1.5 whitespace-pre-line">
                      {selected.ownerResponse}
                    </p>
                  </div>
                ) : null}

                {selected.property ? (
                  <div className="flex items-center justify-between rounded-md border border-neutral-200 px-4 py-3">
                    <div>
                      <p className="text-xs text-neutral-500">
                        {selected.property.propertyCode}
                      </p>
                      <p className="text-sm font-semibold text-brand-black">
                        {selected.property.title}
                      </p>
                    </div>
                    <Button variant="outline" size="sm" asChild>
                      <Link href={`/properties/${selected.property.slug}`}>
                        View Listing
                      </Link>
                    </Button>
                  </div>
                ) : null}
              </div>
            </>
          ) : null}
        </DialogContent>
      </Dialog>

      {/* Embedded Messaging Dialog */}
      <Dialog open={chatOpen} onOpenChange={setChatOpen}>
        <DialogContent className="max-w-4xl">
          <DialogHeader>
            <DialogTitle>Direct Enquiry Conversation</DialogTitle>
            <DialogDescription>
              Private real-time messaging with Top One Properties.
            </DialogDescription>
          </DialogHeader>
          <MessagingCenter initialConversationId={chatConvId} />
        </DialogContent>
      </Dialog>
    </div>
  );
}

