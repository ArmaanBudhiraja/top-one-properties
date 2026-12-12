'use client';

import { useParams, useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import { CheckCircle2 } from 'lucide-react';
import { PropertyForm } from '@/components/admin/PropertyForm';
import { ErrorState } from '@/components/ui/state-views';
import { AdminPropertyRecord, getAdminPropertyById } from '@/lib/api/admin';
import { ApiClientError } from '@/lib/api/client';

export default function AdminEditPropertyPage() {
  const params = useParams<{ id: string }>();
  const searchParams = useSearchParams();
  const createdBanner = searchParams.get('created') === '1';

  const [property, setProperty] = useState<AdminPropertyRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadProperty = useCallback(async () => {
    if (!params?.id) return;
    setLoading(true);
    setError(null);
    try {
      const data = await getAdminPropertyById(params.id);
      setProperty(data);
    } catch (err) {
      setError(
        err instanceof ApiClientError
          ? err.message
          : 'Unable to load property details.',
      );
    } finally {
      setLoading(false);
    }
  }, [params?.id]);

  useEffect(() => {
    loadProperty();
  }, [loadProperty]);

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="h-24 animate-pulse rounded-lg border border-neutral-200 bg-white" />
        <div className="h-96 animate-pulse rounded-lg border border-neutral-200 bg-white" />
      </div>
    );
  }

  if (error || !property) {
    return (
      <ErrorState
        title="Property Not Found"
        description={error || 'Unable to load this property.'}
        onRetry={loadProperty}
      />
    );
  }

  return (
    <div className="space-y-6">
      <div className="border-b border-neutral-200 pb-5">
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-brand-gold">
          {property.propertyCode}
        </p>
        <h1 className="mt-1 font-serif text-3xl font-semibold text-brand-black">
          Edit Property
        </h1>
        <p className="mt-1 text-sm text-neutral-600">
          Manage listing fields, privacy controls, dynamic specifications, and
          property images.
        </p>
      </div>

      {createdBanner ? (
        <div className="flex items-center gap-2 rounded-md border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>
            Listing created. You can now upload or reorder additional property
            photographs below.
          </span>
        </div>
      ) : null}

      <PropertyForm mode="edit" initialProperty={property} />
    </div>
  );
}

