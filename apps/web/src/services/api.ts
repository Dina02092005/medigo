import { useSession } from '../stores/session';

const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:3000/api';

export async function api<T = any>(path: string, options: RequestInit = {}): Promise<T> {
  const session = useSession();
  const token = session.token || localStorage.getItem('medigo-token') || '';

  const headers = new Headers(options.headers);
  if (!(options.body instanceof FormData) && !headers.has('content-type')) {
    headers.set('content-type', 'application/json');
  }
  if (token) headers.set('authorization', `Bearer ${token}`);

  const response = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers
  });

  if (response.status === 401) {
    session.logout();
    throw new Error('Session expired. Please sign in again.');
  }

  const body = await response.json().catch(() => ({}));
  if (!response.ok) {
    const errorMsg = Array.isArray(body.message) ? body.message.join(', ') : body.message || 'Request failed';
    throw new Error(errorMsg);
  }

  return body as T;
}

export async function apiBlob(path: string): Promise<Blob> {
  const session = useSession();
  const token = session.token || localStorage.getItem('medigo-token') || '';
  const response = await fetch(`${API_BASE}${path}`, {
    headers: token ? { authorization: `Bearer ${token}` } : {}
  });

  if (response.status === 401) {
    session.logout();
    throw new Error('Session expired. Please sign in again.');
  }
  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    throw new Error(Array.isArray(body.message) ? body.message.join(', ') : body.message || 'Download failed');
  }
  return response.blob();
}
