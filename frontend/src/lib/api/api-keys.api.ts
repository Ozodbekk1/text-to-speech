import { apiRequest } from './client';
import { normalizeApiKey } from './normalizers';
import type { ApiKey, CreateApiKeyResponse } from './api.types';

export const apiKeysApi = {
  async list(): Promise<ApiKey[]> {
    const { data } = await apiRequest<{ apiKeys: Record<string, unknown>[] }>(
      '/api/proxy/api-keys',
    );
    return (data.apiKeys ?? []).map(normalizeApiKey);
  },

  async create(name: string): Promise<CreateApiKeyResponse> {
    const { data } = await apiRequest<CreateApiKeyResponse>(
      '/api/proxy/api-keys',
      {
        method: 'POST',
        body: JSON.stringify({ name: name.trim() }),
      },
    );
    return data;
  },

  async revoke(id: string): Promise<{ message: string; id: string }> {
    const { data } = await apiRequest<{ message: string; id: string }>(
      `/api/proxy/api-keys/${encodeURIComponent(id)}`,
      { method: 'DELETE' },
    );
    return data;
  },
};
