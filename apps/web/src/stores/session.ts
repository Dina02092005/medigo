import { defineStore } from 'pinia';

const API = import.meta.env.VITE_API_URL || 'http://localhost:3000/api';
type SessionUser = { id: string; email: string; role: string };

export const useSession = defineStore('session', {
  state: () => ({
    token: localStorage.getItem('medigo-token') || '',
    user: JSON.parse(localStorage.getItem('medigo-user') || 'null') as SessionUser | null,
    verified: false
  }),
  actions: {
    async login(email: string, password: string) {
      const response = await fetch(`${API}/auth/login`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ email, password })
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(Array.isArray(data.message) ? data.message.join(', ') : data.message || 'Login failed');
      }
      this.token = data.accessToken;
      this.user = data.user;
      this.verified = true;
      localStorage.setItem('medigo-token', this.token);
      localStorage.setItem('medigo-user', JSON.stringify(this.user));
    },
    async verify() {
      if (!this.token) return false;
      const response = await fetch(`${API}/auth/me`, {
        headers: { authorization: `Bearer ${this.token}` }
      });
      if (response.status === 401) {
        this.logout();
        return false;
      }
      if (!response.ok) throw new Error('Could not verify the current session');

      const user = await response.json();
      this.user = { ...this.user, ...user, email: user.email || this.user?.email || '' };
      this.verified = true;
      localStorage.setItem('medigo-user', JSON.stringify(this.user));
      return true;
    },
    logout() {
      this.token = '';
      this.user = null;
      this.verified = false;
      localStorage.removeItem('medigo-token');
      localStorage.removeItem('medigo-user');
    }
  }
});
