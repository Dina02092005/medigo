import { requestErrorMessage, requestFetch } from "../../../shared-assets/request-state";
import Constants from 'expo-constants';

export const apiBase = Constants.expoConfig?.extra?.apiUrl || 'http://10.0.2.2:3000/api';

export class ApiError extends Error {
  constructor(message: string, readonly status?: number) { super(message); this.name = 'ApiError'; }
}

export async function api<T>(path: string, token = '', options: RequestInit = {}): Promise<T> {
  let response: Response;
  try {
    const headers = new Headers(options.headers);
    if (token) headers.set('authorization', `Bearer ${token}`);
    if (!(options.body instanceof FormData)) headers.set('content-type', 'application/json');
    response = await requestFetch(`${apiBase}${path}`, {
      ...options,
      headers,
    });
  } catch (error) {
    throw new ApiError(error instanceof Error ? error.message : 'Connection unavailable. Try again.');
  }
  const body = await response.json().catch(() => ({}));
  if (response.status === 429) {
    throw new ApiError(path === '/auth/login'
      ? 'Too many sign-in attempts. Please wait a minute before trying again.'
      : 'Too many requests. Please wait before trying again.', response.status);
  }
  if (!response.ok) throw new ApiError(requestErrorMessage(response.status, body.message), response.status);
  return body as T;
}
