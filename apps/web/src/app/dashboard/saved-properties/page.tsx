'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { Archive, Trash2 } from 'lucide-react';
import { useAuth } from '@/components/auth/AuthContext';
import { PropertyCard } from '@/components/properties/PropertyCard';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { EmptyState, ErrorState } from '@/components/ui/state-views';
import { ApiClientError } from '@/lib/api/client';
import { formatIstTimestamp } from '@/lib/api/communications';
import {
  DashboardPropertyEntry,
  listSavedProperties,
  unsaveProperty,
} from '@/lib/api/dashboard';

export default function SavedPropertiesPage() {
  const { refreshSavedProperties } = useAuth();
  const [items, setItems] = useState<DashboardPropertyEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [removingId, setRemovingId] = useState<string | null>(null);

  const loadSaved = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await listSavedProperties();
      setItems(data);
    } catch (err) {
      setError(
        err instanceof ApiClientError
          ? err.message
          : 'Unable to load your saved properties.',
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadSaved();
  }, [loadSaved]);

  async function handleRemove(propertyId: string) {
    setRemovingId(propertyId);
    try {
      await unsaveProperty(propertyId);
      setItems((prev) => prev.filter((item) => item.propertyId !== propertyId));
      await refreshSavedProperties();
    } catch {
      // Reload to ensure consistency
      await loadSaved();
    } finally {
      setRemovingId(null);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 border-b border-neutral-200 pb-5 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-brand-gold">
            Shortlist
          </p>
          <h1 className="mt-1 font-serif text-3xl font-semibold text-brand-black">
            Saved Properties
          </h1>
          <p className="mt-1 text-sm text-neutral-600">
            Revisit listings you have shortlisted across Ambala and surrounding
            areas.
          </p>
        </div>

        <Button variant="gold" size="sm" asChild>
          <Link href="/properties">Explore More Listings</Link>
        </Button>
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
          title="Could not load saved properties"
          description={error}
          onRetry={loadSaved}
        />
      ) : items.length === 0 ? (
        <EmptyState
          title="No saved properties yet"
          description="Tap the heart icon on any listing card or property detail page to save homes, plots, or commercial spaces here."
        />
      ) : (
        <div className="grid gap-6 sm:grid-cols-2">
          {items.map((entry) =>
            entry.isAvailable && entry.property ? (
              <div key={entry.propertyId} className="space-y-2">
                <PropertyCard property={entry.property} />
                <div className="flex items-center justify-between px-1 text-xs text-neutral-500">
                  <span>
                    {entry.savedAt
                      ? `Saved ${formatIstTimestamp(entry.savedAt)} IST`
                      : ''}
                  </span>
                  <button
                    type="button"
                    disabled={removingId === entry.propertyId}
                    onClick={() => handleRemove(entry.propertyId)}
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
                      This listing is currently archived or no longer publicly
                      active.
                    </p>
                  </div>

                  <div className="mt-6 flex items-center justify-between border-t border-neutral-200 pt-4">
                    <span className="text-xs text-neutral-500">
                      {entry.savedAt
                        ? `Saved ${formatIstTimestamp(entry.savedAt)} IST`
                        : ''}
                    </span>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={removingId === entry.propertyId}
                      onClick={() => handleRemove(entry.propertyId)}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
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

