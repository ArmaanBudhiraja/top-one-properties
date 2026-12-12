import Image from 'next/image';
import { BRAND_ASSETS, BUSINESS_INFO } from '@top-one/shared';
import { cn } from '@/lib/utils';

interface BrandLogoProps {
  size?: 'sm' | 'md' | 'lg';
  showText?: boolean;
  lightText?: boolean;
  className?: string;
}

const SIZE_MAP = {
  sm: { box: 'h-10 w-10', px: '40px' },
  md: { box: 'h-12 w-12', px: '48px' },
  lg: { box: 'h-20 w-20', px: '80px' },
};

export function BrandLogo({
  size = 'md',
  showText = true,
  lightText = true,
  className,
}: BrandLogoProps) {
  const dims = SIZE_MAP[size];

  return (
    <div className={cn('inline-flex items-center gap-3', className)}>
      <div
        className={cn(
          'relative shrink-0 overflow-hidden rounded-full border border-brand-gold/60 bg-brand-black',
          dims.box,
        )}
      >
        <Image
          src={BRAND_ASSETS.logoPath}
          alt={`${BUSINESS_INFO.name} official emblem`}
          fill
          sizes={dims.px}
          className="object-cover"
          priority
        />
      </div>
      {showText ? (
        <div className="leading-tight">
          <span
            className={cn(
              'block font-serif text-lg font-semibold tracking-wide sm:text-xl',
              lightText ? 'text-brand-white' : 'text-brand-black',
            )}
          >
            {BUSINESS_INFO.name}
          </span>
          <span className="block text-[10px] font-medium uppercase tracking-[0.18em] text-brand-champagne">
            {BUSINESS_INFO.tagline}
          </span>
        </div>
      ) : null}
    </div>
  );
}

