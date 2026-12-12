'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { Archive, Loader2, Trash2 } from 'lucide-react';
import { PropertyCard } from '@/components/properties/PropertyCard';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { EmptyState, ErrorState } from '@/components/ui/state-views';
import { ApiClientError } from '@/lib/api/client';
import { formatIstTimestamp } from '@/lib/api/communications';
import {
  clearRecentlyViewed,
  DashboardPropertyEntry,
  listRecentlyViewed,
  removeRecentlyViewed,
} from '@/lib/api/dashboard';

export default function RecentlyViewedPage() {
  const [items, setItems] = useState<DashboardPropertyEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [clearing, setClearing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadHistory = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await listRecentlyViewed();
      setItems(data);
    } catch (err) {
      setError(
        err instanceof ApiClientError
          ? err.message
          : 'Unable to load your recently viewed properties.',
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadHistory();
  }, [loadHistory]);

  async function handleClearAll() {
    setClearing(true);
    try {
      await clearRecentlyViewed();
      setItems([]);
    } catch (err) {
      setError(
        err instanceof ApiClientError
          ? err.message
          : 'Unable to clear viewing history.',
      );
    } finally {
      setClearing(false);
    }
  }

  async function handleRemoveOne(propertyId: string) {
    try {
      await removeRecentlyViewed(propertyId);
      setItems((prev) => prev.filter((item) => item.propertyId !== propertyId));
    } catch {
      await loadHistory();
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 border-b border-neutral-200 pb-5 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-brand-gold">
            Browsing History
          </p>
          <h1 className="mt-1 font-serif text-3xl font-semibold text-brand-black">
            Recently Viewed Properties
          </h1>
          <p className="mt-1 text-sm text-neutral-600">
            Your last 20 property detail visits while signed in, private to your
            account.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {items.length > 0 ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={clearing}
              onClick={handleClearAll}
              className="border-red-200 text-red-700 hover:bg-red-50"
            >
              {clearing ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Trash2 className="h-3.5 w-3.5" />
              )}
              Clear History
            </Button>
          ) : null}
          <Button variant="gold" size="sm" asChild>
            <Link href="/properties">Browse Properties</Link>
          </Button>
        </div>
      </div>

      {loading ? (
        <div className="grid gap-6 sm:grid-cols-2">
          {Array.from({ length: 4 }).map((_, idx) => (
            <div
              key={idx}
              className="h-72 animate-pulse rounded-lg border border-neutral-200 bg-white"
            />
          ))}
        </div>
      ) : error ? (
        <ErrorState
          title="Could not load viewing history"
          description={error}
          onRetry={loadHistory}
        />
      ) : items.length === 0 ? (
        <EmptyState
          title="Your viewing history is empty"
          description="Properties you inspect while logged in will automatically be remembered here for quick comparison."
        />
      ) : (
        <div className="grid gap-6 sm:grid-cols-2">
          {items.map((entry) =>
            entry.isAvailable && entry.property ? (
              <div key={entry.propertyId} className="space-y-2">
                <PropertyCard property={entry.property} />
                <div className="flex items-center justify-between px-1 text-xs text-neutral-500">
                  <span>
                    {entry.viewedAt
                      ? `Viewed ${formatIstTimestamp(entry.viewedAt)} IST`
                      : ''}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleRemoveOne(entry.propertyId)}
                    className="inline-flex items-center gap-1 font-medium text-neutral-600 hover:text-red-700"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Remove
                  </button>
                </div>
              </div>
            ) : (
              <Card key={entry.propertyId} className="bg-neutral-50">
                <CardContent className="flex h-full flex-col justify-between p-6">
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-xs text-neutral-500">
                        {entry.propertyCode}
                      </span>
                      <Badge variant="closed">
                        {entry.unavailableReason === 'ARCHIVED'
                          ? 'Archived'
                          : 'Unavailable'}
                      </Badge>
                    </div>
                    <div className="mt-4 flex items-center gap-2 text-neutral-500">
                      <Archive className="h-4 w-4 text-brand-gold" />
                      <h2 className="font-serif text-xl font-semibold text-brand-black">
                        {entry.fallbackTitle}
                      </h2>
                    </div>
                    <p className="mt-2 text-xs text-neutral-600">
                      This listing is no longer publicly available.
                    </p>
                  </div>
                  <div className="mt-6 flex items-center justify-between border-t border-neutral-200 pt-4">
                    <span className="text-xs text-neutral-500">
                      {entry.viewedAt
                        ? `Viewed ${formatIstTimestamp(entry.viewedAt)} IST`
                        : ''}
                    </span>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => handleRemoveOne(entry.propertyId)}
                    >
                      Remove
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ),
          )}
        </div>
      )}
    </div>
  );
}

