'use client';

import { useQuery } from '@tanstack/react-query';
import { ttsApi } from '@/lib/api/tts.api';

export function useTtsHealth(refetchInterval?: number) {
  return useQuery({
    queryKey: ['tts', 'health'],
    queryFn: ttsApi.getHealth,
    staleTime: 20_000,
    refetchInterval,
  });
}

export function useTtsVoices() {
  return useQuery({
    queryKey: ['tts', 'voices'],
    queryFn: ttsApi.getVoices,
    staleTime: 300_000,
  });
}

export function useTtsLanguages() {
  return useQuery({
    queryKey: ['tts', 'languages'],
    queryFn: ttsApi.getLanguages,
    staleTime: 300_000,
  });
}

export function useTtsHistory(limit = 50) {
  return useQuery({
    queryKey: ['tts', 'history', limit],
    queryFn: () => ttsApi.getHistory(limit),
  });
}
