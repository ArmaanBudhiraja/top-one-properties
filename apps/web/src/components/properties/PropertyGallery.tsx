'use client';

import Image from 'next/image';
import { useState } from 'react';
import { Expand } from 'lucide-react';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { resolveMediaUrl } from '@/lib/api/properties';
import { cn } from '@/lib/utils';

interface PropertyGalleryProps {
  title: string;
  images: Array<{ url: string; altText?: string | null }>;
}

export function PropertyGallery({ title, images }: PropertyGalleryProps) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [lightboxOpen, setLightboxOpen] = useState(false);

  const safeImages =
    images.length > 0
      ? images
      : [{ url: '/images/hero-villa.jpg', altText: title }];
  const activeItem = safeImages[activeIndex] || safeImages[0];
  const activeSrc = resolveMediaUrl(activeItem.url);

  return (
    <div className="space-y-3">
      <div className="group relative aspect-[16/10] w-full overflow-hidden rounded-lg border border-neutral-200 bg-brand-charcoal">
        <Image
          src={activeSrc}
          alt={activeItem.altText || `${title} — photograph ${activeIndex + 1}`}
          fill
          sizes="(max-width: 1024px) 100vw, 65vw"
          className="object-cover"
          priority
        />
        <button
          type="button"
          onClick={() => setLightboxOpen(true)}
          aria-label="Open full-screen photo view"
          className="absolute bottom-4 right-4 inline-flex items-center gap-1.5 rounded-md border border-white/25 bg-brand-black/75 px-3 py-1.5 text-xs font-medium text-brand-white backdrop-blur-sm transition-colors hover:border-brand-gold hover:text-brand-champagne"
        >
          <Expand className="h-3.5 w-3.5" />
          Expand
        </button>
      </div>

      {safeImages.length > 1 ? (
        <div className="grid grid-cols-4 gap-3 sm:grid-cols-6">
          {safeImages.map((img, idx) => (
            <button
              key={`${img.url}-${idx}`}
              type="button"
              onClick={() => setActiveIndex(idx)}
              aria-label={`View image ${idx + 1}`}
              className={cn(
                'relative aspect-[4/3] overflow-hidden rounded-md border transition-all',
                idx === activeIndex
                  ? 'border-brand-gold ring-2 ring-brand-gold/40'
                  : 'border-neutral-200 opacity-75 hover:opacity-100',
              )}
            >
              <Image
                src={resolveMediaUrl(img.url)}
                alt={img.altText || `${title} thumbnail ${idx + 1}`}
                fill
                sizes="120px"
                className="object-cover"
              />
            </button>
          ))}
        </div>
      ) : null}

      <Dialog open={lightboxOpen} onOpenChange={setLightboxOpen}>
        <DialogContent className="max-w-4xl border-brand-gold/40 bg-brand-black p-2 text-brand-white">
          <DialogTitle className="sr-only">{title} Photo Preview</DialogTitle>
          <div className="relative aspect-[16/10] w-full overflow-hidden rounded-md">
            <Image
              src={activeSrc}
              alt={activeItem.altText || `${title} — enlarged view`}
              fill
              sizes="90vw"
              className="object-contain"
            />
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

