import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const badgeVariants = cva(
  'inline-flex items-center rounded-sm border px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-[0.08em] transition-colors',
  {
    variants: {
      variant: {
        default: 'border-brand-black/15 bg-brand-black text-brand-white',
        gold: 'border-brand-gold/50 bg-brand-gold/15 text-brand-black',
        champagne:
          'border-brand-champagne/40 bg-brand-black/80 text-brand-champagne',
        available:
          'border-emerald-700/20 bg-emerald-50 text-emerald-800',
        underOffer:
          'border-amber-700/25 bg-amber-50 text-amber-900',
        closed:
          'border-neutral-300 bg-neutral-100 text-neutral-700',
        outline:
          'border-neutral-300 bg-white text-neutral-700',
      },
    },
    defaultVariants: {
      variant: 'default',
    },
  },
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, ...props }: BadgeProps) {
  return (
    <span className={cn(badgeVariants({ variant }), className)} {...props} />
  );
}

