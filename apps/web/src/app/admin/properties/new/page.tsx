'use client';

import { PropertyForm } from '@/components/admin/PropertyForm';

export default function AdminNewPropertyPage() {
  return (
    <div className="space-y-6">
      <div className="border-b border-neutral-200 pb-5">
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-brand-gold">
          Create Listing
        </p>
        <h1 className="mt-1 font-serif text-3xl font-semibold text-brand-black">
          Add New Property
        </h1>
        <p className="mt-1 text-sm text-neutral-600">
          Add residential, commercial, plot, or agricultural listings with
          Indian area units, privacy settings, and custom attributes.
        </p>
      </div>

      <PropertyForm mode="create" />
    </div>
  );
}

