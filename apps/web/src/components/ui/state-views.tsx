import { AlertCircle, Building2, RotateCcw } from 'lucide-react';
import { Button } from './button';

export function LoadingGridSkeleton({ count = 6 }: { count?: number }) {
  return (
    <div
      aria-busy="true"
      aria-label="Loading properties"
      className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3"
    >
      {Array.from({ length: count }).map((_, idx) => (
        <div
          key={idx}
          className="overflow-hidden rounded-lg border border-neutral-200 bg-white"
        >
          <div className="aspect-[4/3] w-full animate-pulse bg-neutral-200" />
          <div className="space-y-3 p-5">
            <div className="h-3 w-24 animate-pulse rounded bg-neutral-200" />
            <div className="h-6 w-3/4 animate-pulse rounded bg-neutral-200" />
            <div className="h-4 w-1/2 animate-pulse rounded bg-neutral-100" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function EmptyState({
  title,
  description,
  actionLabel,
  onAction,
}: {
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-lg border border-neutral-200 bg-neutral-50 px-6 py-16 text-center">
      <div className="flex h-12 w-12 items-center justify-center rounded-full border border-brand-gold/40 bg-white text-brand-gold">
        <Building2 className="h-5 w-5" />
      </div>
      <h3 className="mt-4 font-serif text-2xl font-semibold text-brand-black">
        {title}
      </h3>
      <p className="mt-2 max-w-md text-sm text-neutral-600">{description}</p>
      {actionLabel && onAction ? (
        <Button onClick={onAction} variant="outline" className="mt-6">
          <RotateCcw className="h-4 w-4" />
          {actionLabel}
        </Button>
      ) : null}
    </div>
  );
}

export function ErrorState({
  title = 'Unable to load content',
  description,
  onRetry,
}: {
  title?: string;
  description: string;
  onRetry?: () => void;
}) {
  return (
    <div
      role="alert"
      className="flex flex-col items-center justify-center rounded-lg border border-red-200 bg-red-50/70 px-6 py-12 text-center"
    >
      <AlertCircle className="h-8 w-8 text-red-700" />
      <h3 className="mt-3 font-serif text-xl font-semibold text-brand-black">
        {title}
      </h3>
      <p className="mt-1 max-w-md text-sm text-neutral-700">{description}</p>
      {onRetry ? (
        <Button onClick={onRetry} variant="outline" className="mt-5">
          Try Again
        </Button>
      ) : null}
    </div>
  );
}

