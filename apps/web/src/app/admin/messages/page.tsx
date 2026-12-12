'use client';

import { MessagingCenter } from '@/components/messaging/MessagingCenter';

export default function AdminMessagesPage() {
  return (
    <div className="space-y-6">
      <div className="border-b border-neutral-200 pb-5">
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-brand-gold">
          Unified Owner Inbox
        </p>
        <h1 className="mt-1 font-serif text-3xl font-semibold text-brand-black">
          Customer Messaging
        </h1>
        <p className="mt-1 text-sm text-neutral-600">
          Reply to all customer enquiries and property conversations in real
          time from one centralized inbox.
        </p>
      </div>

      <MessagingCenter />
    </div>
  );
}

