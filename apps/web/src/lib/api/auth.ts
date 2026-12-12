import { OtpChannel, ThemePreference, UserRole } from '@top-one/shared';
import { apiRequest } from './client';

export interface AuthUserProfile {
  id: string;
  role: UserRole;
  status: string;
  name: string;
  email: string | null;
  phone: string | null;
  emailVerifiedAt: string | null;
  phoneVerifiedAt: string | null;
  themePreference?: ThemePreference;
  createdAt: string;
}

export interface OtpChallengeResponse {
  message: string;
  challengeToken: string;
  channel: OtpChannel;
  maskedDestination: string;
  expiresInSeconds: number;
}

export interface SessionVerifiedResponse {
  user: AuthUserProfile;
  sessionId: string;
}

export interface RegisterPayload {
  name: string;
  email: string;
  phone: string;
  password: string;
  confirmPassword: string;
  otpChannel?: OtpChannel;
}

export interface LoginStepOnePayload {
  identifier: string;
  password: string;
  otpChannel?: OtpChannel;
}

export interface VerifyOtpChallengePayload {
  challengeToken: string;
  otp: string;
}

export interface ForgotPasswordPayload {
  identifier: string;
  otpChannel?: OtpChannel;
}

export interface ResetPasswordPayload {
  identifier: string;
  otp: string;
  newPassword: string;
  confirmPassword: string;
}

export async function getCsrfToken() {
  return apiRequest<{ csrfToken: string }>('/auth/csrf', {
    method: 'GET',
    skipAuthRefresh: true,
  });
}

export async function registerCustomer(payload: RegisterPayload) {
  return apiRequest<OtpChallengeResponse>('/auth/register', {
    method: 'POST',
    body: payload,
    skipAuthRefresh: true,
  });
}

export async function verifyRegistrationOtp(payload: VerifyOtpChallengePayload) {
  return apiRequest<SessionVerifiedResponse>('/auth/verify-registration', {
    method: 'POST',
    body: payload,
    skipAuthRefresh: true,
  });
}

export async function loginStepOne(payload: LoginStepOnePayload) {
  return apiRequest<OtpChallengeResponse>('/auth/login', {
    method: 'POST',
    body: payload,
    skipAuthRefresh: true,
  });
}

export async function verifyLoginOtp(payload: VerifyOtpChallengePayload) {
  return apiRequest<SessionVerifiedResponse>('/auth/verify-login', {
    method: 'POST',
    body: payload,
    skipAuthRefresh: true,
  });
}

export async function resendOtp(challengeToken: string) {
  return apiRequest<OtpChallengeResponse>('/auth/resend-otp', {
    method: 'POST',
    body: { challengeToken },
    skipAuthRefresh: true,
  });
}

export async function forgotPassword(payload: ForgotPasswordPayload) {
  return apiRequest<{ message: string }>('/auth/forgot-password', {
    method: 'POST',
    body: payload,
    skipAuthRefresh: true,
  });
}

export async function resetPassword(payload: ResetPasswordPayload) {
  return apiRequest<{ message: string }>('/auth/reset-password', {
    method: 'POST',
    body: payload,
    skipAuthRefresh: true,
  });
}

export async function logoutSession() {
  return apiRequest<{ message: string }>('/auth/logout', {
    method: 'POST',
    body: {},
  });
}

export async function getCurrentUser() {
  return apiRequest<AuthUserProfile>('/users/me', {
    method: 'GET',
  });
}

