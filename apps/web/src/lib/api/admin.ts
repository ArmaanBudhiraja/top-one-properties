import {
  AccountStatus,
  AreaUnit,
  AvailabilityStatus,
  DynamicFieldType,
  EnquiryStatus,
  ListingType,
  PreferredContactMethod,
  PublicationStatus,
  SiteVisitStatus,
  UserRole,
} from '@top-one/shared';
import { apiRequest } from './client';
import { PublicPropertyMedia } from './properties';

export interface AdminOverviewData {
  counts: {
    totalProperties: number;
    publishedProperties: number;
    draftProperties: number;
    availableProperties: number;
    soldOrRentedProperties: number;
    totalCustomers: number;
    newEnquiries: number;
    enquiriesAwaitingResponse: number;
    upcomingSiteVisits: number;
    unreadMessages: number;
  };
  charts: {
    enquiriesOverTime: Array<{ date: string; count: number }>;
    propertyAvailabilityDistribution: Array<{
      status: AvailabilityStatus;
      count: number;
    }>;
    enquiryStatusDistribution: Array<{
      status: EnquiryStatus;
      count: number;
    }>;
  };
  recentActivity: AdminAuditLogItem[];
}

export interface AdminAuditLogItem {
  id: string;
  action: string;
  entityType: string;
  entityId: string;
  actor: { id: string; name: string; role: UserRole } | null;
  beforeData: unknown;
  afterData: unknown;
  ipAddress?: string | null;
  createdAt: string;
}

export interface AdminPropertyRecord {
  id: string;
  propertyCode: string;
  slug: string;
  title: string;
  description: string;
  category: { id: string; name: string; slug: string };
  listingType: ListingType;
  price: number | null;
  currency: string;
  priceNegotiable: boolean;
  showPrice: boolean;
  city: string;
  state: string;
  country: string;
  locality: string;
  approximateAreaLabel: string | null;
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
  seoTitle: string | null;
  seoDescription: string | null;
  contactPhone: string | null;
  contactEmail: string | null;
  viewCount: number;
  publishedAt: string | null;
  archivedAt: string | null;
  createdAt: string;
  updatedAt: string;
  media: PublicPropertyMedia[];
  attributes: Array<{
    id: string;
    fieldDefinitionId: string;
    key: string;
    label: string;
    unit: string | null;
    fieldType: DynamicFieldType;
    isActive: boolean;
    value: string | number | boolean | string[] | null;
  }>;
}

export interface AdminDynamicFieldDef {
  id: string;
  name: string | null;
  key: string;
  label: string;
  description: string | null;
  fieldType: DynamicFieldType;
  options: string[] | null;
  unit: string | null;
  isRequired: boolean;
  isFilterable: boolean;
  showOnPublic: boolean;
  sortOrder: number;
  isActive: boolean;
  categoryId: string | null;
  applicableCategories?: Array<{
    categoryId: string;
    category: { id: string; name: string; slug: string };
  }>;
}

export interface AdminEnquiryItem {
  id: string;
  enquiryCode: string;
  customerId: string;
  propertyId: string | null;
  customer: {
    id: string;
    name: string;
    email: string | null;
    phone: string | null;
  };
  property: {
    id: string;
    propertyCode: string;
    slug: string;
    title: string;
    location: string;
  } | null;
  type: string;
  status: EnquiryStatus;
  subject: string;
  message: string;
  preferredContactMethod: PreferredContactMethod;
  contactPhone: string | null;
  contactEmail: string | null;
  ownerResponse: string | null;
  internalNotes: string | null;
  siteVisits?: Array<{
    id: string;
    visitCode: string;
    preferredDate: string;
    preferredTimeSlot: string;
    status: SiteVisitStatus;
    scheduledAt: string | null;
    ownerResponse: string | null;
  }>;
  conversation?: { id: string; status: string } | null;
  auditHistory?: AdminAuditLogItem[];
  createdAt: string;
  updatedAt: string;
}

export interface AdminSiteVisitItem {
  id: string;
  visitCode: string;
  customerId: string;
  propertyId: string;
  customer: {
    id: string;
    name: string;
    email: string | null;
    phone: string | null;
  };
  property: {
    id: string;
    propertyCode: string;
    slug: string;
    title: string;
    locality?: string;
    city?: string;
  };
  enquiryId: string | null;
  enquiry?: {
    id: string;
    enquiryCode: string;
    status: EnquiryStatus;
  } | null;
  preferredDate: string;
  preferredTimeSlot: string;
  customerMessage: string | null;
  status: SiteVisitStatus;
  ownerResponse: string | null;
  scheduledAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface AdminCustomerItem {
  id: string;
  role: UserRole;
  status: AccountStatus;
  name: string;
  email: string | null;
  phone: string | null;
  emailVerifiedAt: string | null;
  phoneVerifiedAt: string | null;
  createdAt: string;
  _count: {
    enquiries: number;
    siteVisits: number;
    savedProperties: number;
    customerConversations: number;
  };
}

export interface AdminCustomerDetail extends Omit<AdminCustomerItem, '_count'> {
  enquiries: Array<{
    id: string;
    enquiryCode: string;
    type: string;
    status: EnquiryStatus;
    subject: string;
    ownerResponse: string | null;
    createdAt: string;
    property: {
      id: string;
      propertyCode: string;
      slug: string;
      title: string;
    } | null;
  }>;
  siteVisits: Array<{
    id: string;
    visitCode: string;
    status: SiteVisitStatus;
    preferredDate: string;
    preferredTimeSlot: string;
    scheduledAt: string | null;
    createdAt: string;
    property: {
      id: string;
      propertyCode: string;
      slug: string;
      title: string;
    };
  }>;
  customerConversations: Array<{
    id: string;
    status: string;
    lastMessageAt: string;
    unreadByAdmin: number;
    property: { id: string; propertyCode: string; title: string } | null;
    _count: { messages: number };
  }>;
  savedProperties: Array<{
    createdAt: string;
    property: {
      id: string;
      propertyCode: string;
      slug: string;
      title: string;
      locality: string;
      city: string;
    };
  }>;
}

export interface CmsSectionRecord {
  id: string;
  sectionKey: string;
  title: string;
  content: Record<string, unknown>;
  isPublished: boolean;
  updatedAt: string;
  updatedBy?: { id: string; name: string } | null;
}

export interface TestimonialRecord {
  id: string;
  customerName: string;
  location: string | null;
  quote: string;
  rating: number;
  isPublished: boolean;
  sortOrder: number;
  createdAt: string;
}

export interface PublicCmsResponse {
  sections: Record<
    string,
    { title: string; content: Record<string, unknown>; updatedAt: string }
  >;
  testimonials: Array<{
    id: string;
    customerName: string;
    location: string | null;
    quote: string;
    rating: number;
  }>;
}

export async function getAdminOverview() {
  return apiRequest<AdminOverviewData>('/admin/overview', { method: 'GET' });
}

export async function listAdminProperties(params?: {
  q?: string;
  category?: string;
  listingType?: ListingType;
  publicationStatus?: PublicationStatus;
  availabilityStatus?: AvailabilityStatus;
  locality?: string;
  sort?: string;
  page?: number;
  limit?: number;
}) {
  const sp = new URLSearchParams();
  if (params) {
    for (const [k, v] of Object.entries(params)) {
      if (v !== undefined && v !== null && v !== '') {
        sp.set(k, String(v));
      }
    }
  }
  const qs = sp.toString();
  return apiRequest<{
    items: AdminPropertyRecord[];
    meta: {
      total: number;
      page: number;
      limit: number;
      totalPages: number;
      hasNextPage: boolean;
      hasPrevPage: boolean;
    };
  }>(`/admin/properties${qs ? `?${qs}` : ''}`, { method: 'GET' });
}

export async function getAdminPropertyById(id: string) {
  return apiRequest<AdminPropertyRecord>(`/admin/properties/${id}`, {
    method: 'GET',
  });
}

export async function createAdminProperty(payload: Record<string, unknown>) {
  return apiRequest<AdminPropertyRecord>('/admin/properties', {
    method: 'POST',
    body: payload,
  });
}

export async function updateAdminProperty(
  id: string,
  payload: Record<string, unknown>,
) {
  return apiRequest<AdminPropertyRecord>(`/admin/properties/${id}`, {
    method: 'PATCH',
    body: payload,
  });
}

export async function publishAdminProperty(id: string) {
  return apiRequest<AdminPropertyRecord>(`/admin/properties/${id}/publish`, {
    method: 'POST',
    body: {},
  });
}

export async function unpublishAdminProperty(id: string) {
  return apiRequest<AdminPropertyRecord>(`/admin/properties/${id}/unpublish`, {
    method: 'POST',
    body: {},
  });
}

export async function archiveAdminProperty(id: string) {
  return apiRequest<AdminPropertyRecord>(`/admin/properties/${id}/archive`, {
    method: 'POST',
    body: {},
  });
}

export async function updateAdminPropertyAvailability(
  id: string,
  availabilityStatus: AvailabilityStatus,
) {
  return apiRequest<AdminPropertyRecord>(
    `/admin/properties/${id}/availability`,
    {
      method: 'PATCH',
      body: { availabilityStatus },
    },
  );
}

export async function deleteAdminProperty(id: string) {
  return apiRequest<{ message: string }>(`/admin/properties/${id}`, {
    method: 'DELETE',
  });
}

export async function listAdminDynamicFields(categoryId?: string) {
  const qs = categoryId
    ? `?categoryId=${encodeURIComponent(categoryId)}`
    : '';
  return apiRequest<AdminDynamicFieldDef[]>(`/admin/dynamic-fields${qs}`, {
    method: 'GET',
  });
}

export async function createAdminDynamicField(payload: {
  name?: string;
  key: string;
  label: string;
  description?: string;
  fieldType: DynamicFieldType;
  options?: string[];
  unit?: string;
  isRequired?: boolean;
  showOnPublic?: boolean;
  sortOrder?: number;
  categoryIds?: string[];
}) {
  return apiRequest<AdminDynamicFieldDef>('/admin/dynamic-fields', {
    method: 'POST',
    body: payload,
  });
}

export async function assignPropertyDynamicFields(
  propertyId: string,
  values: Array<{ fieldDefinitionId: string; value: unknown }>,
) {
  return apiRequest<unknown>(`/admin/properties/${propertyId}/fields`, {
    method: 'PUT',
    body: { values },
  });
}

export async function uploadAdminPropertyMedia(
  propertyId: string,
  file: File,
  altText?: string,
  isPrimary?: boolean,
) {
  const formData = new FormData();
  formData.append('file', file);
  if (altText) formData.append('altText', altText);
  if (isPrimary) formData.append('isPrimary', 'true');

  return apiRequest<PublicPropertyMedia>(
    `/admin/properties/${propertyId}/media`,
    {
      method: 'POST',
      body: formData,
    },
  );
}

export async function setAdminPrimaryMedia(propertyId: string, mediaId: string) {
  return apiRequest<PublicPropertyMedia>(
    `/admin/properties/${propertyId}/media/${mediaId}/primary`,
    { method: 'PATCH', body: {} },
  );
}

export async function updateAdminMediaMetadata(
  propertyId: string,
  mediaId: string,
  payload: { altText?: string; sortOrder?: number },
) {
  return apiRequest<PublicPropertyMedia>(
    `/admin/properties/${propertyId}/media/${mediaId}`,
    { method: 'PATCH', body: payload },
  );
}

export async function reorderAdminPropertyMedia(
  propertyId: string,
  mediaIds: string[],
) {
  return apiRequest<PublicPropertyMedia[]>(
    `/admin/properties/${propertyId}/media/reorder`,
    { method: 'PATCH', body: { mediaIds } },
  );
}

export async function deleteAdminPropertyMedia(
  propertyId: string,
  mediaId: string,
) {
  return apiRequest<{ message: string }>(
    `/admin/properties/${propertyId}/media/${mediaId}`,
    { method: 'DELETE' },
  );
}

export async function listAdminEnquiries(params?: {
  status?: EnquiryStatus;
  propertyId?: string;
  search?: string;
  page?: number;
  limit?: number;
}) {
  const sp = new URLSearchParams();
  if (params?.status) sp.set('status', params.status);
  if (params?.propertyId) sp.set('propertyId', params.propertyId);
  if (params?.search) sp.set('search', params.search);
  if (params?.page) sp.set('page', String(params.page));
  if (params?.limit) sp.set('limit', String(params.limit));
  const qs = sp.toString();
  return apiRequest<{
    items: AdminEnquiryItem[];
    meta: { total: number; page: number; limit: number; totalPages: number };
  }>(`/admin/enquiries${qs ? `?${qs}` : ''}`, { method: 'GET' });
}

export async function getAdminEnquiryDetail(id: string) {
  return apiRequest<AdminEnquiryItem>(`/admin/enquiries/${id}`, {
    method: 'GET',
  });
}

export async function updateAdminEnquiryStatus(
  id: string,
  payload: { status: EnquiryStatus; ownerResponse?: string },
) {
  return apiRequest<AdminEnquiryItem>(`/admin/enquiries/${id}/status`, {
    method: 'PATCH',
    body: payload,
  });
}

export async function updateAdminEnquiryNotes(
  id: string,
  internalNotes: string,
) {
  return apiRequest<AdminEnquiryItem>(`/admin/enquiries/${id}/notes`, {
    method: 'PATCH',
    body: { internalNotes },
  });
}

export async function listAdminSiteVisits(params?: {
  status?: SiteVisitStatus;
  page?: number;
  limit?: number;
}) {
  const sp = new URLSearchParams();
  if (params?.status) sp.set('status', params.status);
  if (params?.page) sp.set('page', String(params.page));
  if (params?.limit) sp.set('limit', String(params.limit));
  const qs = sp.toString();
  return apiRequest<{
    items: AdminSiteVisitItem[];
    meta: { total: number; page: number; limit: number; totalPages: number };
  }>(`/admin/site-visits${qs ? `?${qs}` : ''}`, { method: 'GET' });
}

export async function updateAdminSiteVisit(
  id: string,
  payload: {
    status: SiteVisitStatus;
    scheduledAt?: string;
    ownerResponse?: string;
  },
) {
  return apiRequest<AdminSiteVisitItem>(`/admin/site-visits/${id}`, {
    method: 'PATCH',
    body: payload,
  });
}

export async function listAdminCustomers(params?: {
  search?: string;
  status?: AccountStatus;
  page?: number;
  limit?: number;
}) {
  const sp = new URLSearchParams();
  if (params?.search) sp.set('search', params.search);
  if (params?.status) sp.set('status', params.status);
  if (params?.page) sp.set('page', String(params.page));
  if (params?.limit) sp.set('limit', String(params.limit));
  const qs = sp.toString();
  return apiRequest<{
    items: AdminCustomerItem[];
    meta: { total: number; page: number; limit: number; totalPages: number };
  }>(`/admin/customers${qs ? `?${qs}` : ''}`, { method: 'GET' });
}

export async function getAdminCustomerDetail(id: string) {
  return apiRequest<AdminCustomerDetail>(`/admin/customers/${id}`, {
    method: 'GET',
  });
}

export async function listAdminCmsSections() {
  return apiRequest<CmsSectionRecord[]>('/admin/content', { method: 'GET' });
}

export async function updateAdminCmsSection(
  sectionKey: string,
  payload: {
    title?: string;
    content: Record<string, unknown>;
    isPublished?: boolean;
  },
) {
  return apiRequest<CmsSectionRecord>(`/admin/content/${sectionKey}`, {
    method: 'PUT',
    body: payload,
  });
}

export async function listAdminTestimonials() {
  return apiRequest<TestimonialRecord[]>('/admin/testimonials', {
    method: 'GET',
  });
}

export async function createAdminTestimonial(payload: {
  customerName: string;
  location?: string;
  quote: string;
  rating?: number;
  isPublished?: boolean;
  sortOrder?: number;
}) {
  return apiRequest<TestimonialRecord>('/admin/testimonials', {
    method: 'POST',
    body: payload,
  });
}

export async function updateAdminTestimonial(
  id: string,
  payload: Partial<{
    customerName: string;
    location: string | null;
    quote: string;
    rating: number;
    isPublished: boolean;
    sortOrder: number;
  }>,
) {
  return apiRequest<TestimonialRecord>(`/admin/testimonials/${id}`, {
    method: 'PATCH',
    body: payload,
  });
}

export async function deleteAdminTestimonial(id: string) {
  return apiRequest<{ deleted: boolean; id: string }>(
    `/admin/testimonials/${id}`,
    { method: 'DELETE' },
  );
}

export async function listAdminAuditLogs(params?: {
  action?: string;
  entityType?: string;
  from?: string;
  to?: string;
  search?: string;
  page?: number;
  limit?: number;
}) {
  const sp = new URLSearchParams();
  if (params?.action) sp.set('action', params.action);
  if (params?.entityType) sp.set('entityType', params.entityType);
  if (params?.from) sp.set('from', params.from);
  if (params?.to) sp.set('to', params.to);
  if (params?.search) sp.set('search', params.search);
  if (params?.page) sp.set('page', String(params.page));
  if (params?.limit) sp.set('limit', String(params.limit));
  const qs = sp.toString();
  return apiRequest<{
    items: AdminAuditLogItem[];
    availableActions: string[];
    meta: { total: number; page: number; limit: number; totalPages: number };
  }>(`/admin/audit-logs${qs ? `?${qs}` : ''}`, { method: 'GET' });
}

export async function fetchPublicCmsContent(): Promise<PublicCmsResponse> {
  const base =
    process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000/api/v1';
  const res = await fetch(`${base}/content/public`, { cache: 'no-store' });
  if (!res.ok) {
    throw new Error('Unable to load website content.');
  }
  const json = (await res.json()) as { data?: PublicCmsResponse };
  if (!json.data) {
    throw new Error('Invalid website content response.');
  }
  return json.data;
}

