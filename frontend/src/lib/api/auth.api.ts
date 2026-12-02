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

  async updateProfile(payload: {
    name: string;
    avatarUrl?: string;
  }): Promise<AuthSession> {
    const { data } = await apiRequest<AuthSession>('/api/auth/profile', {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
    return data;
  },

  async changePassword(payload: {
    currentPassword?: string;
    newPassword: string;
  }): Promise<{ ok: boolean; message: string }> {
    const { data } = await apiRequest<{ ok: boolean; message: string }>(
      '/api/auth/change-password',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
    );
    return data;
  },

  async deleteAccount(payload: {
    confirmation: string;
    password?: string;
  }): Promise<{ ok: boolean; message: string }> {
    const { data } = await apiRequest<{ ok: boolean; message: string }>(
      '/api/auth/account',
      {
        method: 'DELETE',
        body: JSON.stringify(payload),
      },
    );
    return data;
  },
};
