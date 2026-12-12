import {
  AreaUnit,
  AvailabilityStatus,
  DynamicFieldType,
  ListingType,
  MediaType,
  PublicationStatus,
} from '@top-one/shared';
import { API_BASE_URL, ApiClientError, apiRequest } from './client';

export interface PublicPropertyCategory {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  sortOrder: number;
  publishedCount: number;
}

export interface PublicPropertyMedia {
  id: string;
  type: MediaType;
  url: string;
  altText: string | null;
  sortOrder: number;
  isPrimary: boolean;
}

export interface PublicPropertyAttribute {
  key: string;
  label: string;
  unit: string | null;
  fieldType: DynamicFieldType;
  value: string | number | boolean | string[];
}

export interface PublicProperty {
  id: string;
  propertyCode: string;
  slug: string;
  title: string;
  description: string;
  category: {
    id: string;
    name: string;
    slug: string;
  };
  listingType: ListingType;
  price: number | null;
  currency: string;
  priceNegotiable: boolean;
  showPrice: boolean;
  city: string;
  state: string;
  country: string;
  locality: string;
  approximateAreaLabel: string;
  addressLine: string | null;
  latitude: number | null;
  longitude: number | null;
  showExactLocation: boolean;
  areaValue: number;
  areaUnit: AreaUnit;
  areaSqFt: number;
  features: string[];
  availabilityStatus: AvailabilityStatus;
  publicationStatus: PublicationStatus;
  isFeatured: boolean;
  seoTitle?: string | null;
  seoDescription?: string | null;
  contactPhone?: string | null;
  contactEmail?: string | null;
  publishedAt: string | null;
  createdAt: string;
  media: PublicPropertyMedia[];
  attributes: PublicPropertyAttribute[];
}

export interface PaginatedPropertiesResponse {
  items: PublicProperty[];
  meta: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
    hasNextPage: boolean;
    hasPrevPage: boolean;
  };
}

export interface PropertyFilterParams {
  q?: string;
  city?: string;
  locality?: string;
  category?: string;
  listingType?: string;
  availabilityStatus?: string;
  minPrice?: string;
  maxPrice?: string;
  minArea?: string;
  maxArea?: string;
  areaUnit?: string;
  sort?: string;
  page?: number;
  limit?: number;
}

export function resolveMediaUrl(url: string): string {
  if (!url) return '/images/hero-villa.jpg';
  if (url.startsWith('/api/')) {
    const origin = API_BASE_URL.replace(/\/api\/v1\/?$/, '');
    return `${origin}${url}`;
  }
  return url;
}

export async function fetchPropertyCategories(): Promise<
  PublicPropertyCategory[]
> {
  return apiRequest<PublicPropertyCategory[]>('/property-categories', {
    method: 'GET',
    cache: 'no-store',
  });
}

export async function fetchFeaturedProperties(): Promise<PublicProperty[]> {
  return apiRequest<PublicProperty[]>('/properties/featured', {
    method: 'GET',
    cache: 'no-store',
  });
}

export async function fetchProperties(
  params: PropertyFilterParams = {},
): Promise<PaginatedPropertiesResponse> {
  const qs = new URLSearchParams();
  for (const [key, val] of Object.entries(params)) {
    if (val !== undefined && val !== null && val !== '' && val !== 'all') {
      qs.set(key, String(val));
    }
  }
  const query = qs.toString();
  return apiRequest<PaginatedPropertiesResponse>(
    query ? `/properties?${query}` : '/properties',
    {
      method: 'GET',
      cache: 'no-store',
    },
  );
}

export async function fetchPropertyBySlug(
  slug: string,
): Promise<PublicProperty | null> {
  try {
    return await apiRequest<PublicProperty>(
      `/properties/${encodeURIComponent(slug)}`,
      {
        method: 'GET',
        cache: 'no-store',
      },
    );
  } catch (error) {
    if (error instanceof ApiClientError && error.statusCode === 404) {
      return null;
    }
    throw error;
  }
}

