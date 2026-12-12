import { BUSINESS_INFO } from '@top-one/shared';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/**
 * Prevents open-redirect attacks on ?next= parameters by allowing only
 * relative app paths starting with a single forward slash.
 */
export function sanitizeNextPath(rawPath: string | null | undefined): string {
  if (!rawPath) return '/';
  const trimmed = rawPath.trim();
  if (!trimmed.startsWith('/') || trimmed.startsWith('//') || trimmed.includes('\\')) {
    return '/';
  }
  return trimmed;
}

export function buildWhatsAppUrl(message: string): string {
  const digits = BUSINESS_INFO.phoneE164.replace(/\D/g, '');
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}

export function buildPhoneHref(): string {
  return `tel:${BUSINESS_INFO.phoneE164}`;
}

