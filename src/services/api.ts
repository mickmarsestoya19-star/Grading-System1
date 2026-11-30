import type { UserRole } from '../shared/validation';

export interface AuthUser {
  id: number;
  institutionalId: string;
  username: string;
  email: string;
  role: UserRole;
  status: 'pending' | 'approved' | 'rejected' | 'suspended' | 'inactive';
  emailVerified: boolean;
  firstName: string;
  middleName: string;
  lastName: string;
  dateOfBirth: string;
  gender: string;
  contactNumber: string;
  avatarUrl: string;
  profile?: Record<string, unknown>;
}

export class ApiError extends Error {
  status: number;
  code?: string;
  accountStatus?: string;
  field?: string;

  constructor(
    message: string,
    status: number,
    options?: { code?: string; accountStatus?: string; field?: string }
  ) {
    super(message);
    this.status = status;
    this.code = options?.code;
    this.accountStatus = options?.accountStatus;
    this.field = options?.field;
  }
}

// Held strictly in JS memory (never localStorage or sessionStorage)
let inMemoryToken: string | null = null;

export function setMemoryAuthToken(token: string | null): void {
  inMemoryToken = token;
}

export function clearMemoryAuthToken(): void {
  inMemoryToken = null;
}

export async function apiFetch<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const headers = new Headers(options.headers || {});
  headers.set('X-Requested-With', 'MDC-CGMS-Client');
  if (options.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  if (inMemoryToken) {
    headers.set('Authorization', `Bearer ${inMemoryToken}`);
  }

  const response = await fetch(path, {
    ...options,
    headers,
    credentials: 'include',
  });

  const contentType = response.headers.get('content-type') || '';
  let data: { error?: string; code?: string; accountStatus?: string; field?: string } = {};
  if (contentType.includes('application/json')) {
    data = await response.json();
  } else {
    const rawText = await response.text();
    const looksLikeHtml = rawText.trim().startsWith('<');
    data = {
      error: looksLikeHtml
        ? response.status === 403
          ? 'Access denied (403 Forbidden). Your account may be pending approval or lack permission for this portal.'
          : `Request failed with status ${response.status}. Please try again.`
        : rawText,
    };
  }

  if (!response.ok) {
    throw new ApiError(
      data?.error || 'An unexpected server error occurred.',
      response.status,
      {
        code: data?.code,
        accountStatus: data?.accountStatus,
        field: data?.field,
      }
    );
  }

  return data as T;
}
