import Constants from 'expo-constants';

const apiBase = Constants.expoConfig?.extra?.apiUrl || 'http://10.0.2.2:3000/api';

export class ApiError extends Error {
  constructor(message: string, readonly status?: number) { super(message); this.name = 'ApiError'; }
}

export async function api<T>(path: string, token = '', options: RequestInit = {}): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${apiBase}${path}`, {
      ...options,
      headers: { ...(token ? { authorization: `Bearer ${token}` } : {}), 'content-type': 'application/json', ...options.headers },
    });
  } catch {
    throw new ApiError('Connection unavailable. Check your network and try again.');
  }
  const body = await response.json().catch(() => ({}));
  if (!response.ok) throw new ApiError(Array.isArray(body.message) ? body.message.join(', ') : body.message || 'Request failed', response.status);
  return body as T;
}
