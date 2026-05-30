import { getIdToken } from '@/config/firebase';
import type { ApiErrorResponse } from '@/types';

const BASE_URL = '/api';

/**
 * Custom API error
 */
export class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
    public code?: string,
    public details?: Record<string, string[]>
  ) {
    super(message);
    this.name = 'ApiError';
  }

  get isUnauthorized(): boolean {
    return this.status === 401;
  }

  get isForbidden(): boolean {
    return this.status === 403;
  }

  get isNotFound(): boolean {
    return this.status === 404;
  }

  get isQuotaExceeded(): boolean {
    return this.status === 402;
  }
}

/**
 * Make an authenticated API request
 */
async function request<T>(
  method: string,
  path: string,
  options: {
    body?: unknown;
    params?: Record<string, string | number | undefined>;
    requiresAuth?: boolean;
  } = {}
): Promise<T> {
  const { body, params, requiresAuth = true } = options;

  // Build URL with query params
  const url = new URL(`${BASE_URL}${path}`, window.location.origin);
  if (params) {
    for (const [key, value] of Object.entries(params)) {
      if (value !== undefined) {
        url.searchParams.set(key, String(value));
      }
    }
  }

  // Build headers
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };

  // Add auth token if required
  if (requiresAuth) {
    const token = await getIdToken();
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }
  }

  // Make request
  const response = await fetch(url.toString(), {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });

  // Handle errors
  if (!response.ok) {
    let errorData: ApiErrorResponse;
    try {
      errorData = await response.json();
    } catch {
      errorData = { error: response.statusText };
    }
    throw new ApiError(
      errorData.error,
      response.status,
      errorData.code,
      errorData.details
    );
  }

  // Parse response
  if (response.status === 204) {
    return undefined as T;
  }

  return response.json();
}

/**
 * Upload a file (multipart/form-data)
 */
async function upload<T>(path: string, formData: FormData): Promise<T> {
  const token = await getIdToken();

  const headers: Record<string, string> = {};
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const response = await fetch(`${BASE_URL}${path}`, {
    method: 'POST',
    headers,
    body: formData,
  });

  if (!response.ok) {
    let errorData: ApiErrorResponse;
    try {
      errorData = await response.json();
    } catch {
      errorData = { error: response.statusText };
    }
    throw new ApiError(
      errorData.error,
      response.status,
      errorData.code,
      errorData.details
    );
  }

  return response.json();
}

// HTTP method helpers
export const api = {
  get: <T>(path: string, params?: Record<string, string | number | undefined>) =>
    request<T>('GET', path, { params }),

  post: <T>(path: string, body?: unknown) =>
    request<T>('POST', path, { body }),

  patch: <T>(path: string, body?: unknown) =>
    request<T>('PATCH', path, { body }),

  put: <T>(path: string, body?: unknown) =>
    request<T>('PUT', path, { body }),

  delete: <T>(path: string) =>
    request<T>('DELETE', path),

  upload: <T>(path: string, formData: FormData) =>
    upload<T>(path, formData),

  // Unauthenticated request
  public: {
    get: <T>(path: string, params?: Record<string, string | number | undefined>) =>
      request<T>('GET', path, { params, requiresAuth: false }),
  },
};

export { ApiError as default };
