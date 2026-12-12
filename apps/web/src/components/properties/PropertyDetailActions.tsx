'use client';

import { useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import {
  Calendar,
  Check,
  CheckCircle2,
  Heart,
  Loader2,
  MessageCircle,
  MessageSquare,
  Phone,
  Share2,
} from 'lucide-react';
import { BUSINESS_INFO, PreferredContactMethod } from '@top-one/shared';
import { useAuth } from '@/components/auth/AuthContext';
import { MessagingCenter } from '@/components/messaging/MessagingCenter';
import { Button } from '@/components/ui/button';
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
import { Textarea } from '@/components/ui/textarea';
import { ApiClientError } from '@/lib/api/client';
import {
  createEnquiry,
  CustomerEnquiryItem,
  formatIstTimestamp,
  getOrCreateConversation,
  requestSiteVisit,
  SiteVisitItem,
} from '@/lib/api/communications';
import { recordRecentlyViewed } from '@/lib/api/dashboard';
import { buildPhoneHref, buildWhatsAppUrl } from '@/lib/utils';

interface PropertyDetailActionsProps {
  propertyId: string;
  slug: string;
  title: string;
  propertyCode: string;
}

const TIME_SLOTS = [
  '10:00 AM - 11:30 AM',
  '11:30 AM - 01:00 PM',
  '02:30 PM - 04:00 PM',
  '04:00 PM - 05:30 PM',
];

export function PropertyDetailActions({
  propertyId,
  slug,
  title,
  propertyCode,
}: PropertyDetailActionsProps) {
  const searchParams = useSearchParams();
  const { user, requireAuth, isPropertySaved, toggleSavedProperty } = useAuth();

  const isSaved = isPropertySaved(propertyId);
  const [copied, setCopied] = useState(false);
  const [saving, setSaving] = useState(false);
  const [activeModal, setActiveModal] = useState<
    'enquire' | 'visit' | 'chat' | null
  >(null);

  // Enquiry state
  const [subject, setSubject] = useState(`Enquiry: ${title} (${propertyCode})`);
  const [message, setMessage] = useState('');
  const [contactMethod, setContactMethod] = useState<PreferredContactMethod>(
    PreferredContactMethod.PHONE,
  );
  const [enqLoading, setEnqLoading] = useState(false);
  const [enqError, setEnqError] = useState<string | null>(null);
  const [createdEnquiry, setCreatedEnquiry] =
    useState<CustomerEnquiryItem | null>(null);

  // Site visit state
  const [visitDate, setVisitDate] = useState('');
  const [visitSlot, setVisitSlot] = useState(TIME_SLOTS[0]);
  const [visitNotes, setVisitNotes] = useState('');
  const [visitLoading, setVisitLoading] = useState(false);
  const [visitError, setVisitError] = useState<string | null>(null);
  const [createdVisit, setCreatedVisit] = useState<SiteVisitItem | null>(null);

  // Live conversation state
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [chatStarting, setChatStarting] = useState(false);

  const whatsappUrl = buildWhatsAppUrl(
    `Hello ${BUSINESS_INFO.ownerName}, I am interested in ${title} (${propertyCode}). Please share details.`,
  );

  // Record authenticated view in customer's recently viewed history
  useEffect(() => {
    if (!user) return;
    recordRecentlyViewed(propertyId).catch(() => {
      // Non-critical tracking failure should never interrupt property browsing
    });
  }, [user, propertyId]);

  // Auto-open requested modal after returning from /login?next=/properties/[slug]?action=...
  useEffect(() => {
    const action = searchParams.get('action');
    if (user && (action === 'enquire' || action === 'visit')) {
      setActiveModal(action);
    }
  }, [user, searchParams]);

  async function handleProtectedAction(action: 'enquire' | 'visit' | 'save' | 'chat') {
    const labelMap = {
      enquire: 'submit an enquiry for this property',
      visit: 'schedule a site visit',
      save: 'save this property to your favourites',
      chat: 'message the consultant directly',
    };
    const nextUrl = `/properties/${slug}?action=${action}`;

    if (!requireAuth(labelMap[action], nextUrl)) {
      return;
    }

    if (action === 'save') {
      setSaving(true);
      try {
        await toggleSavedProperty(propertyId, nextUrl);
      } finally {
        setSaving(false);
      }
      return;
    }

    if (action === 'chat') {
      openLiveChat();
      return;
    }

    setEnqError(null);
    setVisitError(null);
    setActiveModal(action);
  }

  async function openLiveChat(enquiryId?: string) {
    setChatStarting(true);
    try {
      const conv = await getOrCreateConversation({ propertyId, enquiryId });
      setConversationId(conv.id);
      setActiveModal('chat');
    } catch {
      setActiveModal('chat');
    } finally {
      setChatStarting(false);
    }
  }

  async function handleEnquirySubmit(e: React.FormEvent) {
    e.preventDefault();
    setEnqError(null);
    if (subject.trim().length < 3 || message.trim().length < 10) {
      setEnqError(
        'Please enter a subject and a message (at least 10 characters).',
      );
      return;
    }

    setEnqLoading(true);
    try {
      const res = await createEnquiry({
        propertyId,
        subject: subject.trim(),
        message: message.trim(),
        preferredContactMethod: contactMethod,
      });
      setCreatedEnquiry(res);
      setMessage('');
    } catch (err) {
      setEnqError(
        err instanceof ApiClientError
          ? err.message
          : 'Unable to submit your enquiry. Please try again.',
      );
    } finally {
      setEnqLoading(false);
    }
  }

  async function handleVisitSubmit(e: React.FormEvent) {
    e.preventDefault();
    setVisitError(null);
    if (!visitDate) {
      setVisitError('Please select a preferred visit date and time.');
      return;
    }

    const parsed = new Date(visitDate);
    if (Number.isNaN(parsed.getTime()) || parsed <= new Date()) {
      setVisitError('Preferred site visit date must be in the future.');
      return;
    }

    setVisitLoading(true);
    try {
      const res = await requestSiteVisit({
        propertyId,
        preferredDate: parsed.toISOString(),
        preferredTimeSlot: visitSlot,
        customerMessage: visitNotes.trim() || undefined,
      });
      setCreatedVisit(res);
      setVisitNotes('');
    } catch (err) {
      setVisitError(
        err instanceof ApiClientError
          ? err.message
          : 'Unable to submit site visit request.',
      );
    } finally {
      setVisitLoading(false);
    }
  }

  async function handleShare() {
    const shareUrl =
      typeof window !== 'undefined'
        ? window.location.href
        : `/properties/${slug}`;
    try {
      if (navigator.share) {
        await navigator.share({ title, url: shareUrl });
        return;
      }
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      // Ignore if dismissed
    }
  }

  const minDateTimeLocal = new Date(Date.now() + 60 * 60 * 1000)
    .toISOString()
    .slice(0, 16);

  return (
    <div className="space-y-3">
      <Button
        type="button"
        variant="gold"
        size="lg"
        className="w-full"
        onClick={() => handleProtectedAction('enquire')}
      >
        <MessageSquare className="h-4 w-4" />
        Enquire About Property
      </Button>

      <Button
        type="button"
        variant="default"
        size="lg"
        className="w-full"
        onClick={() => handleProtectedAction('visit')}
      >
        <Calendar className="h-4 w-4" />
        Schedule a Site Visit
      </Button>

      <Button
        type="button"
        variant="outline"
        className="w-full"
        disabled={chatStarting}
        onClick={() => handleProtectedAction('chat')}
      >
        {chatStarting ? (
          <Loader2 className="h-4 w-4 animate-spin" />
        ) : (
          <MessageSquare className="h-4 w-4 text-brand-gold" />
        )}
        Message Consultant Live
      </Button>

      <div className="grid grid-cols-2 gap-2.5">
        <Button type="button" variant="outline" asChild>
          <a href={whatsappUrl} target="_blank" rel="noopener noreferrer">
            <MessageCircle className="h-4 w-4 text-emerald-700" />
            WhatsApp
          </a>
        </Button>
        <Button type="button" variant="outline" asChild>
          <a href={buildPhoneHref()}>
            <Phone className="h-4 w-4 text-brand-gold" />
            Call {BUSINESS_INFO.phone}
          </a>
        </Button>
      </div>

      <div className="grid grid-cols-2 gap-2.5">
        <Button
          type="button"
          variant={isSaved ? 'outline' : 'ghost'}
          className={
            isSaved
              ? 'border-brand-gold bg-brand-gold/10 text-brand-black'
              : 'border border-neutral-200'
          }
          disabled={saving}
          onClick={() => handleProtectedAction('save')}
        >
          <Heart
            className={
              isSaved
                ? 'h-4 w-4 fill-brand-gold text-brand-gold'
                : 'h-4 w-4 text-brand-gold'
            }
          />
          {isSaved ? 'Saved Property' : 'Save Property'}
        </Button>
        <Button
          type="button"
          variant="ghost"
          className="border border-neutral-200"
          onClick={handleShare}
        >
          {copied ? (
            <>
              <Check className="h-4 w-4 text-emerald-700" />
              Link Copied
            </>
          ) : (
            <>
              <Share2 className="h-4 w-4" />
              Share Listing
            </>
          )}
        </Button>
      </div>

      {/* Enquiry Dialog */}
      <Dialog
        open={activeModal === 'enquire'}
        onOpenChange={(open) => !open && setActiveModal(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Enquire About {propertyCode}</DialogTitle>
            <DialogDescription>
              Submit an enquiry directly to {BUSINESS_INFO.ownerName}. Status
              updates and responses will appear in your notifications.
            </DialogDescription>
          </DialogHeader>

          {createdEnquiry ? (
            <div className="space-y-4 rounded-md border border-emerald-200 bg-emerald-50/70 p-4">
              <div className="flex items-center gap-2 text-emerald-800">
                <CheckCircle2 className="h-5 w-5" />
                <span className="font-semibold">
                  Enquiry Submitted ({createdEnquiry.enquiryCode})
                </span>
              </div>
              <p className="text-xs leading-relaxed text-neutral-700">
                Your enquiry is now <strong>{createdEnquiry.status}</strong>. We
                will respond via your preferred contact method (
                {createdEnquiry.preferredContactMethod}).
              </p>
              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  variant="gold"
                  size="sm"
                  onClick={() => openLiveChat(createdEnquiry.id)}
                >
                  <MessageSquare className="h-4 w-4" />
                  Open Live Chat
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setCreatedEnquiry(null);
                    setActiveModal(null);
                  }}
                >
                  Done
                </Button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleEnquirySubmit} className="space-y-4" noValidate>
              <FormField id="enq-subject" label="Subject" required>
                <Input
                  id="enq-subject"
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  required
                />
              </FormField>

              <FormField id="enq-method" label="Preferred Contact Method">
                <Select
                  value={contactMethod}
                  onValueChange={(v) =>
                    setContactMethod(v as PreferredContactMethod)
                  }
                >
                  <SelectTrigger id="enq-method">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={PreferredContactMethod.PHONE}>
                      Phone Call
                    </SelectItem>
                    <SelectItem value={PreferredContactMethod.WHATSAPP}>
                      WhatsApp
                    </SelectItem>
                    <SelectItem value={PreferredContactMethod.EMAIL}>
                      Email
                    </SelectItem>
                  </SelectContent>
                </Select>
              </FormField>

              <FormField id="enq-message" label="Message" required>
                <Textarea
                  id="enq-message"
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="Ask about title documents, price flexibility, possession timeline..."
                  required
                />
              </FormField>

              {enqError ? (
                <p role="alert" className="text-xs text-red-600">
                  {enqError}
                </p>
              ) : null}

              <Button
                type="submit"
                variant="gold"
                className="w-full"
                disabled={enqLoading}
              >
                {enqLoading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Submitting...
                  </>
                ) : (
                  'Submit Enquiry'
                )}
              </Button>
            </form>
          )}
        </DialogContent>
      </Dialog>

      {/* Site Visit Request Dialog */}
      <Dialog
        open={activeModal === 'visit'}
        onOpenChange={(open) => !open && setActiveModal(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Request a Site Visit</DialogTitle>
            <DialogDescription>
              Choose your preferred future date and time window (IST). Our
              consultant will confirm availability shortly.
            </DialogDescription>
          </DialogHeader>

          {createdVisit ? (
            <div className="space-y-4 rounded-md border border-emerald-200 bg-emerald-50/70 p-4">
              <div className="flex items-center gap-2 text-emerald-800">
                <CheckCircle2 className="h-5 w-5" />
                <span className="font-semibold">
                  Visit Requested ({createdVisit.visitCode})
                </span>
              </div>
              <p className="text-xs leading-relaxed text-neutral-700">
                Requested for{' '}
                <strong>
                  {formatIstTimestamp(createdVisit.preferredDate)} IST
                </strong>{' '}
                ({createdVisit.preferredTimeSlot}). Current status:{' '}
                <strong>{createdVisit.status}</strong>.
              </p>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  setCreatedVisit(null);
                  setActiveModal(null);
                }}
              >
                Close
              </Button>
            </div>
          ) : (
            <form onSubmit={handleVisitSubmit} className="space-y-4" noValidate>
              <FormField
                id="visit-date"
                label="Preferred Date & Time (IST)"
                required
              >
                <Input
                  id="visit-date"
                  type="datetime-local"
                  min={minDateTimeLocal}
                  value={visitDate}
                  onChange={(e) => setVisitDate(e.target.value)}
                  required
                />
              </FormField>

              <FormField id="visit-slot" label="Preferred Window">
                <Select value={visitSlot} onValueChange={setVisitSlot}>
                  <SelectTrigger id="visit-slot">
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

              <FormField id="visit-notes" label="Notes (Optional)">
                <Textarea
                  id="visit-notes"
                  value={visitNotes}
                  onChange={(e) => setVisitNotes(e.target.value)}
                  placeholder="Any specific details you would like prepared on site..."
                />
              </FormField>

              {visitError ? (
                <p role="alert" className="text-xs text-red-600">
                  {visitError}
                </p>
              ) : null}

              <Button
                type="submit"
                variant="gold"
                className="w-full"
                disabled={visitLoading}
              >
                {visitLoading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Submitting Request...
                  </>
                ) : (
                  'Request Site Visit'
                )}
              </Button>
            </form>
          )}
        </DialogContent>
      </Dialog>

      {/* Live Messaging Dialog */}
      <Dialog
        open={activeModal === 'chat'}
        onOpenChange={(open) => !open && setActiveModal(null)}
      >
        <DialogContent className="max-w-4xl">
          <DialogHeader>
            <DialogTitle>Live Consultation Chat</DialogTitle>
            <DialogDescription>
              Private real-time messaging for {title} ({propertyCode}).
            </DialogDescription>
          </DialogHeader>
          <MessagingCenter initialConversationId={conversationId} />
        </DialogContent>
      </Dialog>
    </div>
  );
}
