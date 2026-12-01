import { apiRequest } from './client';
import type { AuthSession } from './api.types';

export const authApi = {
  async login(payload: { email: string; password: string }): Promise<AuthSession> {
    const { data } = await apiRequest<AuthSession>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    return data;
  },

  async register(payload: {
    name: string;
    email: string;
    password: string;
  }): Promise<AuthSession> {
    const { data } = await apiRequest<AuthSession>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    return data;
  },

  async me(): Promise<AuthSession> {
    const { data } = await apiRequest<AuthSession>('/api/auth/me', {
      method: 'GET',
    });
    return data;
  },

  async logout(): Promise<void> {
    await apiRequest<{ ok: boolean }>('/api/auth/logout', {
      method: 'POST',
    });
  },
};
