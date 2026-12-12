export interface ApiEnvelope<T> {
  success: true;
  data: T;
  timestamp: string;
}

export interface ApiErrorEnvelope {
  success: false;
  statusCode: number;
  error: string;
  message: string | string[];
  path: string;
  timestamp: string;
}

export class ApiClientError extends Error {
  readonly statusCode: number;
  readonly errorCode: string;
  readonly details: string | string[];

  constructor(
    statusCode: number,
    errorCode: string,
    message: string | string[],
  ) {
    const formatted = Array.isArray(message) ? message.join('. ') : message;
    super(formatted);
    this.name = 'ApiClientError';
    this.statusCode = statusCode;
    this.errorCode = errorCode;
    this.details = message;
  }
}

export const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000/api/v1';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

function readCookie(name: string): string | null {
  if (typeof document === 'undefined') return null;
  const parts = document.cookie.split(';');
  for (const part of parts) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    if (key === name) {
      return decodeURIComponent(part.slice(idx + 1).trim());
    }
  }
  return null;
}

async function ensureCsrfToken(): Promise<string | null> {
  const existing = readCookie('topone_csrf');
  if (existing) return existing;

  try {
    const res = await fetch(`${API_BASE_URL}/auth/csrf`, {
      method: 'GET',
      credentials: 'include',
    });
    if (!res.ok) return null;
    const body = (await res.json()) as ApiEnvelope<{ csrfToken: string }>;
    return body?.data?.csrfToken ?? readCookie('topone_csrf');
  } catch {
    return null;
  }
}

interface RequestOptions extends Omit<RequestInit, 'body'> {
  body?: unknown;
  skipAuthRefresh?: boolean;
}

/**
 * Centralized cookie-based API client.
 * - Uses HttpOnly cookies (`credentials: 'include'`) — never localStorage.
 * - Unwraps `{ success, data }` envelopes cleanly.
 * - Attaches `x-csrf-token` on mutating requests.
 * - Performs a single refresh attempt on 401 before failing.
 */
export async function apiRequest<T>(
  path: string,
  options: RequestOptions = {},
): Promise<T> {
  const method = (options.method || 'GET').toUpperCase();
  const headers = new Headers(options.headers);
  const isFormData =
    typeof FormData !== 'undefined' && options.body instanceof FormData;

  if (options.body !== undefined && !isFormData && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  if (!SAFE_METHODS.has(method)) {
    const csrfToken = await ensureCsrfToken();
    if (csrfToken) {
      headers.set('x-csrf-token', csrfToken);
    }
  }

  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      ...options,
      method,
      headers,
      credentials: 'include',
      body:
        options.body === undefined
          ? undefined
          : isFormData
            ? (options.body as FormData)
            : JSON.stringify(options.body),
    });
  } catch {
    throw new ApiClientError(
      0,
      'NetworkError',
      'Unable to reach Top One Properties server. Please check your connection and try again.',
    );
  }

  if (
    response.status === 401 &&
    !options.skipAuthRefresh &&
    path !== '/auth/refresh' &&
    path !== '/auth/login' &&
    path !== '/auth/verify-login'
  ) {
    const refreshed = await tryRefreshSession();
    if (refreshed) {
      return apiRequest<T>(path, { ...options, skipAuthRefresh: true });
    }
  }

  const contentType = response.headers.get('content-type') || '';
  const payload = contentType.includes('application/json')
    ? await response.json()
    : null;

  if (!response.ok) {
    const errBody = payload as Partial<ApiErrorEnvelope> | null;
    throw new ApiClientError(
      response.status,
      errBody?.error || 'RequestFailed',
      errBody?.message || 'An unexpected error occurred.',
    );
  }

  const successBody = payload as ApiEnvelope<T> | null;
  if (successBody && 'data' in successBody) {
    return successBody.data;
  }

  return payload as T;
}

async function tryRefreshSession(): Promise<boolean> {
  try {
    const csrfToken = await ensureCsrfToken();
    const headers = new Headers({ 'Content-Type': 'application/json' });
    if (csrfToken) {
      headers.set('x-csrf-token', csrfToken);
    }
    const res = await fetch(`${API_BASE_URL}/auth/refresh`, {
      method: 'POST',
      credentials: 'include',
      headers,
      body: JSON.stringify({}),
    });
    return res.ok;
  } catch {
    return false;
  }
}

