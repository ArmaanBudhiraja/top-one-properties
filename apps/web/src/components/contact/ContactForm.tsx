'use client';

import { useState } from 'react';
import { CheckCircle2, Loader2, Lock, Send } from 'lucide-react';
import { BUSINESS_INFO, PreferredContactMethod } from '@top-one/shared';
import { useAuth } from '@/components/auth/AuthContext';
import { Button } from '@/components/ui/button';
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
} from '@/lib/api/communications';

export function ContactForm() {
  const { user, isLoading, requireAuth } = useAuth();
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [preferredMethod, setPreferredMethod] =
    useState<PreferredContactMethod>(PreferredContactMethod.PHONE);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submittedEnquiry, setSubmittedEnquiry] =
    useState<CustomerEnquiryItem | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (!requireAuth('send an enquiry to our consultant', '/contact')) {
      return;
    }

    if (subject.trim().length < 3) {
      setError('Please enter a brief subject (at least 3 characters).');
      return;
    }

    if (message.trim().length < 10) {
      setError(
        'Please include a few details in your message (at least 10 characters).',
      );
      return;
    }

    setSubmitting(true);
    try {
      const created = await createEnquiry({
        subject: subject.trim(),
        message: message.trim(),
        preferredContactMethod: preferredMethod,
      });
      setSubmittedEnquiry(created);
      setSubject('');
      setMessage('');
    } catch (err) {
      setError(
        err instanceof ApiClientError
          ? err.message
          : 'Unable to submit enquiry. Please try again.',
      );
    } finally {
      setSubmitting(false);
    }
  }

  if (submittedEnquiry) {
    return (
      <div className="rounded-lg border border-emerald-200 bg-emerald-50/70 p-6">
        <CheckCircle2 className="h-7 w-7 text-emerald-700" />
        <h3 className="mt-3 font-serif text-2xl font-semibold text-brand-black">
          Enquiry Received ({submittedEnquiry.enquiryCode})
        </h3>
        <p className="mt-2 text-sm leading-relaxed text-neutral-700">
          Thank you, <strong>{user?.name}</strong>. Your enquiry is recorded with
          status <strong>{submittedEnquiry.status}</strong>.{' '}
          {BUSINESS_INFO.ownerName} will reach out via your preferred method (
          {submittedEnquiry.preferredContactMethod}), and you will receive an
          in-app notification as soon as it updates.
        </p>
        <Button
          type="button"
          variant="outline"
          className="mt-4"
          onClick={() => setSubmittedEnquiry(null)}
        >
          Send Another Enquiry
        </Button>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5" noValidate>
      {!isLoading && !user ? (
        <div className="flex items-start gap-2.5 rounded-md border border-brand-gold/40 bg-[#FAF9F6] p-3.5 text-xs text-neutral-700">
          <Lock className="mt-0.5 h-4 w-4 shrink-0 text-brand-gold" />
          <span>
            Signing in is required before submitting an enquiry so we can verify
            your contact details and keep your conversation history secure.
          </span>
        </div>
      ) : user ? (
        <div className="rounded-md border border-neutral-200 bg-[#FAF9F6] px-4 py-3 text-xs text-neutral-700">
          Submitting as <strong>{user.name}</strong> ({user.email || user.phone})
        </div>
      ) : null}

      <FormField id="contact-subject" label="Subject" required>
        <Input
          id="contact-subject"
          value={subject}
          onChange={(e) => setSubject(e.target.value)}
          placeholder="e.g., Looking for a residential plot in Sector 7"
        />
      </FormField>

      <FormField id="contact-method" label="Preferred Contact Method">
        <Select
          value={preferredMethod}
          onValueChange={(v) => setPreferredMethod(v as PreferredContactMethod)}
        >
          <SelectTrigger id="contact-method">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={PreferredContactMethod.PHONE}>
              Phone Call
            </SelectItem>
            <SelectItem value={PreferredContactMethod.WHATSAPP}>
              WhatsApp
            </SelectItem>
            <SelectItem value={PreferredContactMethod.EMAIL}>Email</SelectItem>
          </SelectContent>
        </Select>
      </FormField>

      <FormField id="contact-message" label="Your Requirements" required>
        <Textarea
          id="contact-message"
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder="Share preferred locality, budget range, area requirement, or a good time to call..."
        />
      </FormField>

      {error ? (
        <p role="alert" className="text-sm text-red-600">
          {error}
        </p>
      ) : null}

      <Button
        type="submit"
        variant="gold"
        size="lg"
        className="w-full sm:w-auto"
        disabled={submitting}
      >
        {submitting ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" />
            Submitting...
          </>
        ) : (
          <>
            <Send className="h-4 w-4" />
            {user ? 'Send Enquiry' : 'Sign In & Send Enquiry'}
          </>
        )}
      </Button>
    </form>
  );
}
