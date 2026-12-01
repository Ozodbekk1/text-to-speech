'use client';

import * as React from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { apiKeysApi } from '@/lib/api/api-keys.api';
import { ApiError } from '@/lib/api/api.errors';
import type { ApiKey, CreateApiKeyResponse } from '@/lib/api/api.types';
import { useAuth } from '@/providers/app-providers';

export function useApiKeys() {
  const queryClient = useQueryClient();
  const { plan } = useAuth();

  const [createOpen, setCreateOpen] = React.useState(false);
  const [newlyCreated, setNewlyCreated] =
    React.useState<CreateApiKeyResponse | null>(null);
  const [revokeTarget, setRevokeTarget] = React.useState<ApiKey | null>(null);

  const keysQuery = useQuery({
    queryKey: ['api-keys'],
    queryFn: apiKeysApi.list,
  });

  const createMutation = useMutation({
    mutationFn: (name: string) => apiKeysApi.create(name),
    onSuccess: async (created) => {
      setCreateOpen(false);
      setNewlyCreated(created);
      await queryClient.invalidateQueries({ queryKey: ['api-keys'] });
      toast.success('API key created');
    },
    onError: (err) => {
      toast.error('Could not create API key', {
        description: err instanceof ApiError ? err.message : 'Request failed.',
      });
    },
  });

  const revokeMutation = useMutation({
    mutationFn: (id: string) => apiKeysApi.revoke(id),
    onSuccess: async () => {
      setRevokeTarget(null);
      await queryClient.invalidateQueries({ queryKey: ['api-keys'] });
      toast.success('API key revoked');
    },
    onError: (err) => {
      toast.error('Revoke failed', {
        description: err instanceof ApiError ? err.message : 'Request failed.',
      });
    },
  });

  const keys = keysQuery.data ?? [];
  const activeCount = keys.filter((k) => k.active).length;
  const maxKeys = plan?.maxApiKeys ?? 2;

  return {
    keys,
    activeCount,
    maxKeys,
    isLoading: keysQuery.isLoading,
    error: keysQuery.error,
    refetch: keysQuery.refetch,
    createOpen,
    setCreateOpen,
    newlyCreated,
    setNewlyCreated,
    revokeTarget,
    setRevokeTarget,
    createMutation,
    revokeMutation,
  };
}
