import type { Metadata } from 'next';
import { Suspense } from 'react';
import { BUSINESS_INFO } from '@top-one/shared';
import { PropertiesBrowser } from '@/components/properties/PropertiesBrowser';
import { LoadingGridSkeleton } from '@/components/ui/state-views';

export const metadata: Metadata = {
  title: 'Properties in Ambala',
  description: `Browse residential homes, commercial showrooms, residential and commercial plots, and agricultural land in Ambala with ${BUSINESS_INFO.name}.`,
};

export default function PropertiesPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
          <LoadingGridSkeleton count={6} />
        </div>
      }
    >
      <PropertiesBrowser />
    </Suspense>
  );
}

