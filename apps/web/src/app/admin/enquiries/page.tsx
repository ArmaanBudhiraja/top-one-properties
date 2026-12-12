'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import {
  ExternalLink,
  Loader2,
  Lock,
  MessageSquare,
  Search,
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
  AdminEnquiryItem,
  getAdminEnquiryDetail,
  listAdminEnquiries,
  listAdminProperties,
  updateAdminEnquiryNotes,
  updateAdminEnquiryStatus,
} from '@/lib/api/admin';
import { ApiClientError } from '@/lib/api/client';
import {
  formatIstTimestamp,
  getOrCreateConversation,
} from '@/lib/api/communications';

export default function AdminEnquiriesPage() {
  const [enquiries, setEnquiries] = useState<AdminEnquiryItem[]>([]);
  const [propertyOptions, setPropertyOptions] = useState<
    Array<{ id: string; title: string; propertyCode: string }>
  >([]);
  const [statusFilter, setStatusFilter] = useState<'ALL' | EnquiryStatus>('ALL');
  const [propertyFilter, setPropertyFilter] = useState('ALL');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  // Detail / Manage modal state
  const [selected, setSelected] = useState<AdminEnquiryItem | null>(null);
  const [nextStatus, setNextStatus] = useState<EnquiryStatus>(
    EnquiryStatus.SUBMITTED,
  );
  const [ownerResponse, setOwnerResponse] = useState('');
  const [internalNotes, setInternalNotes] = useState('');
  const [savingStatus, setSavingStatus] = useState(false);
  const [savingNotes, setSavingNotes] = useState(false);

  // Embedded Messaging dialog
  const [chatConvId, setChatConvId] = useState<string | null>(null);
  const [chatOpen, setChatOpen] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [enqRes, propRes] = await Promise.all([
        listAdminEnquiries({
          status: statusFilter === 'ALL' ? undefined : statusFilter,
          propertyId: propertyFilter === 'ALL' ? undefined : propertyFilter,
          limit: 40,
        }),
        listAdminProperties({ limit: 50 }),
      ]);
      setEnquiries(enqRes.items);
      setPropertyOptions(
        propRes.items.map((p) => ({
          id: p.id,
          title: p.title,
          propertyCode: p.propertyCode,
        })),
      );
    } catch (err) {
      setError(
        err instanceof ApiClientError
          ? err.message
          : 'Unable to load customer enquiries.',
      );
    } finally {
      setLoading(false);
    }
  }, [statusFilter, propertyFilter]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  async function openDetail(item: AdminEnquiryItem) {
    setSelected(item);
    setNextStatus(item.status);
    setOwnerResponse(item.ownerResponse || '');
    setInternalNotes(item.internalNotes || '');
    try {
      const full = await getAdminEnquiryDetail(item.id);
      setSelected(full);
      setNextStatus(full.status);
      setOwnerResponse(full.ownerResponse || '');
      setInternalNotes(full.internalNotes || '');
    } catch {
      // Keep list record on transient fetch failure
    }
  }

  async function handleSaveStatus(e: React.FormEvent) {
    e.preventDefault();
    if (!selected) return;
    setSavingStatus(true);
    setToast(null);
    try {
      const updated = await updateAdminEnquiryStatus(selected.id, {
        status: nextStatus,
        ownerResponse: ownerResponse.trim() || undefined,
      });
      setEnquiries((prev) =>
        prev.map((item) => (item.id === updated.id ? updated : item)),
      );
      setSelected((prev) => (prev ? { ...prev, ...updated } : updated));
      setToast(
        `Updated ${updated.enquiryCode} to ${ENQUIRY_STATUS_DETAILS[updated.status].label} and notified customer.`,
      );
    } catch (err) {
      setToast(
        err instanceof ApiClientError
          ? err.message
          : 'Unable to update enquiry status.',
      );
    } finally {
      setSavingStatus(false);
    }
  }

  async function handleSaveNotes(e: React.FormEvent) {
    e.preventDefault();
    if (!selected) return;
    setSavingNotes(true);
    setToast(null);
    try {
      const updated = await updateAdminEnquiryNotes(selected.id, internalNotes);
      setEnquiries((prev) =>
        prev.map((item) => (item.id === updated.id ? updated : item)),
      );
      setSelected((prev) => (prev ? { ...prev, ...updated } : updated));
      setToast(`Saved private internal notes for ${updated.enquiryCode}.`);
    } catch (err) {
      setToast(
        err instanceof ApiClientError
          ? err.message
          : 'Unable to save internal notes.',
      );
    } finally {
      setSavingNotes(false);
    }
  }

  async function handleOpenChat(item: AdminEnquiryItem) {
    if (item.conversation?.id) {
      setChatConvId(item.conversation.id);
      setChatOpen(true);
      return;
    }
    try {
      const conv = await getOrCreateConversation({
        enquiryId: item.id,
        propertyId: item.propertyId ?? undefined,
      });
      setChatConvId(conv.id);
      setChatOpen(true);
    } catch {
      setChatOpen(true);
    }
  }

  const filtered = enquiries.filter((item) => {
    if (!search.trim()) return true;
    const q = search.trim().toLowerCase();
    return (
      item.enquiryCode.toLowerCase().includes(q) ||
      item.subject.toLowerCase().includes(q) ||
      item.customer.name.toLowerCase().includes(q) ||
      (item.customer.phone || '').toLowerCase().includes(q) ||
      (item.customer.email || '').toLowerCase().includes(q) ||
      (item.property?.title || '').toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-6">
      <div className="border-b border-neutral-200 pb-5">
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-brand-gold">
          Customer Lead Inbox
        </p>
        <h1 className="mt-1 font-serif text-3xl font-semibold text-brand-black">
          Enquiry Management
        </h1>
        <p className="mt-1 text-sm text-neutral-600">
          Review customer enquiries, send public updates, maintain private
          owner notes, and launch direct conversations.
        </p>
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="grid gap-3 p-4 sm:grid-cols-3">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-neutral-400" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search code, customer, phone, subject..."
              className="pl-9"
            />
          </div>

          <Select
            value={statusFilter}
            onValueChange={(v) => setStatusFilter(v as 'ALL' | EnquiryStatus)}
          >
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">All Statuses</SelectItem>
              {Object.values(EnquiryStatus).map((st) => (
                <SelectItem key={st} value={st}>
                  {ENQUIRY_STATUS_DETAILS[st].label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select value={propertyFilter} onValueChange={setPropertyFilter}>
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">All Properties</SelectItem>
              {propertyOptions.map((p) => (
                <SelectItem key={p.id} value={p.id}>
                  {p.propertyCode} — {p.title}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </CardContent>
      </Card>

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
          title="Could not load enquiries"
          description={error}
          onRetry={loadData}
        />
      ) : filtered.length === 0 ? (
        <EmptyState
          title="No enquiries match your filters"
          description="Customer enquiries from property pages and the contact form will appear here."
        />
      ) : (
        <div className="space-y-4">
          {filtered.map((item) => (
            <Card key={item.id}>
              <CardContent className="flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-start">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs text-neutral-500">
                      {item.enquiryCode}
                    </span>
                    <Badge variant="gold">
                      {ENQUIRY_STATUS_DETAILS[item.status].label}
                    </Badge>
                    <span className="text-xs text-neutral-500">
                      {formatIstTimestamp(item.createdAt)} IST
                    </span>
                  </div>

                  <h2 className="mt-2 font-serif text-xl font-semibold text-brand-black">
                    {item.subject}
                  </h2>

                  <p className="mt-1 text-xs text-neutral-700">
                    Customer:{' '}
                    <span className="font-semibold">{item.customer.name}</span>{' '}
                    · {item.contactPhone || item.customer.phone || ''}{' '}
                    {item.contactEmail || item.customer.email
                      ? `· ${item.contactEmail || item.customer.email}`
                      : ''}
                  </p>

                  {item.property ? (
                    <Link
                      href={`/properties/${item.property.slug}`}
                      target="_blank"
                      className="mt-1 inline-flex items-center gap-1 text-xs font-medium text-brand-gold hover:underline"
                    >
                      {item.property.propertyCode}: {item.property.title}
                      <ExternalLink className="h-3 w-3" />
                    </Link>
                  ) : null}

                  <p className="mt-2 line-clamp-2 text-sm text-neutral-600">
                    {item.message}
                  </p>
                </div>

                <div className="flex shrink-0 flex-wrap gap-2 sm:flex-col">
                  <Button
                    type="button"
                    variant="gold"
                    size="sm"
                    onClick={() => openDetail(item)}
                  >
                    Manage & Reply
                  </Button>
                  {item.conversation?.id ? (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => handleOpenChat(item)}
                    >
                      <MessageSquare className="h-3.5 w-3.5 text-brand-gold" />
                      Open Chat
                    </Button>
                  ) : null}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Enquiry Management Modal */}
      <Dialog
        open={Boolean(selected)}
        onOpenChange={(open) => !open && setSelected(null)}
      >
        <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto">
          {selected ? (
            <>
              <DialogHeader>
                <DialogTitle>{selected.subject}</DialogTitle>
                <DialogDescription>
                  {selected.enquiryCode} · Customer: {selected.customer.name} (
                  {selected.contactPhone || selected.customer.phone || 'No phone'}
                  )
                </DialogDescription>
              </DialogHeader>

              <div className="space-y-5">
                <div className="rounded-md border border-neutral-200 bg-neutral-50 p-4 text-sm">
                  <p className="text-xs font-semibold uppercase tracking-[0.1em] text-neutral-500">
                    Customer Message
                  </p>
                  <p className="mt-1.5 whitespace-pre-line text-neutral-800">
                    {selected.message}
                  </p>
                  <p className="mt-2 text-xs text-neutral-500">
                    Preferred contact: {selected.preferredContactMethod}
                  </p>
                </div>

                {/* Customer-Facing Status & Response */}
                <form
                  onSubmit={handleSaveStatus}
                  className="space-y-3 rounded-md border border-brand-gold/35 bg-white p-4"
                >
                  <p className="text-xs font-semibold uppercase tracking-[0.12em] text-brand-gold">
                    Public Status & Customer Response (Visible to Customer)
                  </p>
                  <FormField id="enq-status-select" label="Enquiry Status">
                    <Select
                      value={nextStatus}
                      onValueChange={(v) => setNextStatus(v as EnquiryStatus)}
                    >
                      <SelectTrigger id="enq-status-select">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {Object.values(EnquiryStatus).map((st) => (
                          <SelectItem key={st} value={st}>
                            {ENQUIRY_STATUS_DETAILS[st].label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </FormField>

                  <FormField
                    id="enq-owner-response"
                    label="Customer-Facing Response"
                  >
                    <Textarea
                      id="enq-owner-response"
                      rows={3}
                      value={ownerResponse}
                      onChange={(e) => setOwnerResponse(e.target.value)}
                      placeholder="Write a helpful status update visible to the customer..."
                    />
                  </FormField>

                  <Button type="submit" variant="gold" size="sm" disabled={savingStatus}>
                    {savingStatus ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : null}
                    Update Status & Notify Customer
                  </Button>
                </form>

                {/* Private Owner Internal Notes */}
                <form
                  onSubmit={handleSaveNotes}
                  className="space-y-3 rounded-md border border-neutral-300 bg-neutral-50 p-4"
                >
                  <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.12em] text-brand-black">
                    <Lock className="h-3.5 w-3.5 text-brand-gold" />
                    Private Internal Notes (Owner Only — Never Exposed)
                  </p>
                  <FormField id="enq-internal-notes" label="Internal Notes">
                    <Textarea
                      id="enq-internal-notes"
                      rows={3}
                      value={internalNotes}
                      onChange={(e) => setInternalNotes(e.target.value)}
                      placeholder="Private negotiation margin, owner verification notes, or follow-up reminders..."
                    />
                  </FormField>
                  <Button
                    type="submit"
                    variant="outline"
                    size="sm"
                    disabled={savingNotes}
                  >
                    {savingNotes ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : null}
                    Save Private Notes
                  </Button>
                </form>

                {/* Audit History */}
                {selected.auditHistory && selected.auditHistory.length > 0 ? (
                  <div className="space-y-2 border-t border-neutral-200 pt-3">
                    <p className="text-xs font-semibold uppercase tracking-[0.1em] text-neutral-500">
                      Enquiry Audit History
                    </p>
                    <div className="space-y-1.5 text-xs text-neutral-600">
                      {selected.auditHistory.map((log) => (
                        <div
                          key={log.id}
                          className="flex items-center justify-between"
                        >
                          <span className="font-medium">{log.action}</span>
                          <span>{formatIstTimestamp(log.createdAt)} IST</span>
                        </div>
                      ))}
                    </div>
                  </div>
                ) : null}
              </div>
            </>
          ) : null}
        </DialogContent>
      </Dialog>

      <Dialog open={chatOpen} onOpenChange={setChatOpen}>
        <DialogContent className="max-w-4xl">
          <DialogHeader>
            <DialogTitle>Customer Conversation</DialogTitle>
            <DialogDescription>
              Direct real-time thread linked to this enquiry.
            </DialogDescription>
          </DialogHeader>
          <MessagingCenter initialConversationId={chatConvId} />
        </DialogContent>
      </Dialog>
    </div>
  );
}

