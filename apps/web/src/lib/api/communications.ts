import {
  ConversationStatus,
  EnquiryStatus,
  MessageType,
  NotificationType,
  PreferredContactMethod,
  SiteVisitStatus,
  UserRole,
} from '@top-one/shared';
import { apiRequest } from './client';

export interface CustomerEnquiryItem {
  id: string;
  enquiryCode: string;
  propertyId: string | null;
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
  siteVisits?: Array<{
    id: string;
    visitCode: string;
    preferredDate: string;
    preferredTimeSlot: string;
    status: SiteVisitStatus;
    scheduledAt: string | null;
    ownerResponse: string | null;
  }>;
  conversation?: {
    id: string;
    status: ConversationStatus;
    unreadByCustomer: number;
  } | null;
  createdAt: string;
  updatedAt: string;
}

export interface SiteVisitItem {
  id: string;
  visitCode: string;
  propertyId: string;
  property: {
    id: string;
    propertyCode: string;
    slug: string;
    title: string;
    locality?: string;
    city?: string;
    approximateAreaLabel?: string | null;
    showExactLocation?: boolean;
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

export interface ChatMessageItem {
  id: string;
  conversationId: string;
  senderId: string;
  messageType: MessageType;
  body: string;
  readAt: string | null;
  createdAt: string;
  sender: {
    id: string;
    name: string;
    role: UserRole;
  };
}

export interface ConversationItem {
  id: string;
  customerId: string;
  propertyId: string | null;
  enquiryId: string | null;
  status: ConversationStatus;
  lastMessageAt: string;
  unreadByCustomer: number;
  unreadByAdmin: number;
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
    locality: string;
    city: string;
  } | null;
  enquiry: {
    id: string;
    enquiryCode: string;
    subject: string;
    status: EnquiryStatus;
  } | null;
  messages: ChatMessageItem[];
}

export interface NotificationItem {
  id: string;
  userId: string;
  type: NotificationType;
  title: string;
  body: string;
  relatedEntityId: string | null;
  link: string | null;
  isRead: boolean;
  readAt: string | null;
  createdAt: string;
}

export function formatIstTimestamp(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(d);
}

// Enquiries
export async function createEnquiry(payload: {
  propertyId?: string;
  subject: string;
  message: string;
  preferredContactMethod?: PreferredContactMethod;
  contactPhone?: string;
  contactEmail?: string;
}) {
  return apiRequest<CustomerEnquiryItem>('/enquiries', {
    method: 'POST',
    body: payload,
  });
}

export async function listMyEnquiries(params?: {
  status?: EnquiryStatus;
  page?: number;
  limit?: number;
}) {
  const sp = new URLSearchParams();
  if (params?.status) sp.set('status', params.status);
  if (params?.page) sp.set('page', String(params.page));
  if (params?.limit) sp.set('limit', String(params.limit));
  const qs = sp.toString();
  return apiRequest<{
    items: CustomerEnquiryItem[];
    meta: { total: number; page: number; limit: number; totalPages: number };
  }>(`/enquiries${qs ? `?${qs}` : ''}`, {
    method: 'GET',
  });
}

export async function getMyEnquiry(id: string) {
  return apiRequest<CustomerEnquiryItem>(`/enquiries/${id}`, {
    method: 'GET',
  });
}

export async function cancelMyEnquiry(id: string) {
  return apiRequest<CustomerEnquiryItem>(`/enquiries/${id}/cancel`, {
    method: 'POST',
    body: {},
  });
}

// Site Visits
export async function requestSiteVisit(payload: {
  propertyId: string;
  enquiryId?: string;
  preferredDate: string;
  preferredTimeSlot: string;
  customerMessage?: string;
}) {
  return apiRequest<SiteVisitItem>('/site-visits', {
    method: 'POST',
    body: payload,
  });
}

export async function listMySiteVisits(params?: {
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
    items: SiteVisitItem[];
    meta: { total: number; page: number; limit: number; totalPages: number };
  }>(`/site-visits${qs ? `?${qs}` : ''}`, {
    method: 'GET',
  });
}

export async function cancelMySiteVisit(id: string) {
  return apiRequest<SiteVisitItem>(`/site-visits/${id}/cancel`, {
    method: 'POST',
    body: {},
  });
}

export async function requestSiteVisitReschedule(
  id: string,
  payload: {
    preferredDate: string;
    preferredTimeSlot: string;
    customerMessage?: string;
  },
) {
  return apiRequest<SiteVisitItem>(`/site-visits/${id}/reschedule-request`, {
    method: 'POST',
    body: payload,
  });
}

// Messaging
export async function getOrCreateConversation(payload: {
  propertyId?: string;
  enquiryId?: string;
}) {
  return apiRequest<ConversationItem>('/conversations', {
    method: 'POST',
    body: payload,
  });
}

export async function listConversations() {
  return apiRequest<ConversationItem[]>('/conversations', {
    method: 'GET',
  });
}

export async function listConversationMessages(
  conversationId: string,
  page = 1,
  limit = 40,
) {
  return apiRequest<{
    items: ChatMessageItem[];
    meta: { total: number; page: number; limit: number; totalPages: number };
  }>(`/conversations/${conversationId}/messages?page=${page}&limit=${limit}`, {
    method: 'GET',
  });
}

export async function sendConversationMessage(
  conversationId: string,
  body: string,
) {
  return apiRequest<ChatMessageItem>(
    `/conversations/${conversationId}/messages`,
    {
      method: 'POST',
      body: { body },
    },
  );
}

export async function markConversationRead(conversationId: string) {
  return apiRequest<{ conversationId: string; markedCount: number }>(
    `/conversations/${conversationId}/read`,
    {
      method: 'POST',
      body: {},
    },
  );
}

// Notifications
export async function listNotifications(limit = 15) {
  return apiRequest<{
    items: NotificationItem[];
    unreadCount: number;
  }>(`/notifications?limit=${limit}`, {
    method: 'GET',
  });
}

export async function getUnreadNotificationCount() {
  return apiRequest<{ unreadCount: number }>('/notifications/unread-count', {
    method: 'GET',
  });
}

export async function markNotificationRead(id: string) {
  return apiRequest<{ notification: NotificationItem; unreadCount: number }>(
    `/notifications/${id}/read`,
    {
      method: 'PATCH',
      body: {},
    },
  );
}

export async function markAllNotificationsRead() {
  return apiRequest<{ updatedCount: number; unreadCount: number }>(
    '/notifications/read-all',
    {
      method: 'POST',
      body: {},
    },
  );
}

