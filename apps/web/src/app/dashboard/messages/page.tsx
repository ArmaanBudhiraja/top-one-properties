'use client';

import { useState } from 'react';
import { MessageSquarePlus } from 'lucide-react';
import { MessagingCenter } from '@/components/messaging/MessagingCenter';
import { Button } from '@/components/ui/button';
import { ApiClientError } from '@/lib/api/client';
import { getOrCreateConversation } from '@/lib/api/communications';

export default function CustomerMessagesPage() {
  const [selectedConversationId, setSelectedConversationId] = useState<
    string | null
  >(null);
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);

  async function handleStartGeneralConversation() {
    setStarting(true);
    setError(null);
    try {
      const conv = await getOrCreateConversation({});
      setSelectedConversationId(conv.id);
      setRefreshKey((k) => k + 1);
    } catch (err) {
      setError(
        err instanceof ApiClientError
          ? err.message
          : 'Unable to start conversation right now.',
      );
    } finally {
      setStarting(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 border-b border-neutral-200 pb-5 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-brand-gold">
            Real-Time Advisory
          </p>
          <h1 className="mt-1 font-serif text-3xl font-semibold text-brand-black">
            Messages
          </h1>
          <p className="mt-1 text-sm text-neutral-600">
            Private, encrypted real-time conversations with Deepak Budhiraja at
            Top One Properties.
          </p>
        </div>

        <Button
          type="button"
          variant="gold"
          size="sm"
          disabled={starting}
          onClick={handleStartGeneralConversation}
        >
          <MessageSquarePlus className="h-4 w-4" />
          Start General Chat
        </Button>
      </div>

      {error ? (
        <div
          role="alert"
          className="rounded-md border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-800"
        >
          {error}
        </div>
      ) : null}

      <MessagingCenter
        key={refreshKey}
        initialConversationId={selectedConversationId}
      />
    </div>
  );
}

