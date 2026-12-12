import { OtpChannel, ThemePreference } from '@top-one/shared';
import { AuthUserProfile, OtpChallengeResponse } from './auth';
import { apiRequest } from './client';
import { CustomerEnquiryItem, SiteVisitItem } from './communications';
import { PublicProperty } from './properties';

export interface DashboardPropertyEntry {
  propertyId: string;
  savedAt?: string;
  viewedAt?: string;
  isAvailable: boolean;
  unavailableReason: string | null;
  fallbackTitle: string;
  propertyCode: string;
  slug: string;
  property: PublicProperty | null;
}

export interface CustomerDashboardOverview {
  counts: {
    activeEnquiries: number;
    totalEnquiries: number;
    upcomingSiteVisits: number;
    unreadMessages: number;
    unreadNotifications: number;
    savedProperties: number;
    recentlyViewed: number;
  };
  recentEnquiries: CustomerEnquiryItem[];
  upcomingVisits: SiteVisitItem[];
  recentlyViewed: DashboardPropertyEntry[];
}

export interface UserSessionItem {
  id: string;
  deviceName: string | null;
  userAgent: string | null;
  ipAddress: string | null;
  lastActiveAt: string;
  expiresAt: string;
  createdAt: string;
  isCurrent: boolean;
}

export async function getCustomerDashboardOverview() {
  return apiRequest<CustomerDashboardOverview>('/users/me/dashboard', {
    method: 'GET',
  });
}

export async function listSavedPropertyIds() {
  return apiRequest<{ propertyIds: string[] }>('/users/me/saved-properties/ids', {
    method: 'GET',
  });
}

export async function listSavedProperties() {
  return apiRequest<DashboardPropertyEntry[]>('/users/me/saved-properties', {
    method: 'GET',
  });
}

export async function saveProperty(propertyId: string) {
  return apiRequest<{ saved: boolean; propertyId: string }>(
    `/users/me/saved-properties/${propertyId}`,
    {
      method: 'POST',
      body: {},
    },
  );
}

export async function unsaveProperty(propertyId: string) {
  return apiRequest<{ saved: boolean; propertyId: string }>(
    `/users/me/saved-properties/${propertyId}`,
    {
      method: 'DELETE',
    },
  );
}

export async function listRecentlyViewed() {
  return apiRequest<DashboardPropertyEntry[]>('/users/me/recently-viewed', {
    method: 'GET',
  });
}

export async function recordRecentlyViewed(propertyId: string) {
  return apiRequest<{ recorded: boolean; deduplicated?: boolean }>(
    `/users/me/recently-viewed/${propertyId}`,
    {
      method: 'POST',
      body: {},
    },
  );
}

export async function clearRecentlyViewed() {
  return apiRequest<{ clearedCount: number }>('/users/me/recently-viewed', {
    method: 'DELETE',
  });
}

export async function removeRecentlyViewed(propertyId: string) {
  return apiRequest<{ removed: boolean; propertyId: string }>(
    `/users/me/recently-viewed/${propertyId}`,
    {
      method: 'DELETE',
    },
  );
}

export async function updateMyProfile(payload: {
  name?: string;
  themePreference?: ThemePreference;
}) {
  return apiRequest<AuthUserProfile>('/users/me', {
    method: 'PATCH',
    body: payload,
  });
}

export async function initiateContactChange(payload: {
  type: 'EMAIL' | 'PHONE';
  value: string;
  currentPassword: string;
}) {
  return apiRequest<
    OtpChallengeResponse & { channel: OtpChannel }
  >('/users/me/contact-change/initiate', {
    method: 'POST',
    body: payload,
  });
}

export async function verifyContactChange(payload: {
  challengeToken: string;
  otp: string;
}) {
  return apiRequest<AuthUserProfile>('/users/me/contact-change/verify', {
    method: 'POST',
    body: payload,
  });
}

export async function listMySessions() {
  return apiRequest<UserSessionItem[]>('/users/me/sessions', {
    method: 'GET',
  });
}

export async function revokeMySession(sessionId: string) {
  return apiRequest<{ message: string }>(`/users/me/sessions/${sessionId}`, {
    method: 'DELETE',
  });
}

export async function revokeOtherSessions() {
  return apiRequest<{ message: string; revokedSessions: number }>(
    '/users/me/sessions/revoke-others',
    {
      method: 'POST',
      body: {},
    },
  );
}

export async function changePassword(payload: {
  currentPassword: string;
  newPassword: string;
  confirmPassword: string;
}) {
  return apiRequest<{ message: string }>('/auth/change-password', {
    method: 'POST',
    body: payload,
  });
}

export async function logoutAllDevices() {
  return apiRequest<{ message: string; revokedSessions: number }>(
    '/auth/logout-all',
    {
      method: 'POST',
      body: {},
    },
  );
}

export async function deleteMyAccount(payload: {
  currentPassword: string;
  confirmationText: string;
  reason?: string;
}) {
  return apiRequest<{ message: string }>('/users/me/delete-account', {
    method: 'POST',
    body: payload,
  });
}

