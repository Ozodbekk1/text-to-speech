'use client';

import * as React from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { ttsApi } from '@/lib/api/tts.api';
import { ApiError } from '@/lib/api/api.errors';
import type { TtsHistoryItem } from '@/lib/api/api.types';
import { useTtsHistory } from './use-tts-catalog';
import { useDebounce } from './use-debounce';

export function useAudioHistory(limit = 50) {
  const queryClient = useQueryClient();
  const [search, setSearch] = React.useState('');
  const debouncedSearch = useDebounce(search, 200);
  const [deleteTarget, setDeleteTarget] = React.useState<TtsHistoryItem | null>(
    null,
  );

  const historyQuery = useTtsHistory(limit);

  const deleteMutation = useMutation({
    mutationFn: (id: string) => ttsApi.deleteHistory(id),
    onSuccess: async () => {
      setDeleteTarget(null);
      await queryClient.invalidateQueries({ queryKey: ['tts', 'history'] });
      toast.success('Generation deleted');
    },
    onError: (err) => {
      toast.error('Delete failed', {
        description: err instanceof ApiError ? err.message : 'Request failed.',
      });
    },
  });

  const items = historyQuery.data ?? [];
  const filtered = React.useMemo(() => {
    const q = debouncedSearch.trim().toLowerCase();
    if (!q) return items;
    return items.filter(
      (i) =>
        i.textPreview.toLowerCase().includes(q) ||
        i.voice.toLowerCase().includes(q) ||
        i.language.toLowerCase().includes(q),
    );
  }, [items, debouncedSearch]);

  return {
    items,
    filtered,
    search,
    setSearch,
    deleteTarget,
    setDeleteTarget,
    deleteMutation,
    isLoading: historyQuery.isLoading,
    error: historyQuery.error,
    refetch: historyQuery.refetch,
  };
}
