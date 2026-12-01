'use client';

import * as React from 'react';
import type { Voice } from '@/lib/api/api.types';
import { useAudioDock } from '@/providers/audio-dock-provider';
import { MODEL_LABELS } from '@/lib/utils/format';
import { useDebounce } from './use-debounce';
import { useTtsVoices } from './use-tts-catalog';

export function getVoicePreviewTrackId(voiceId: string): string {
  return `voice-preview-${voiceId}`;
}

export function getVoicePreviewUrl(voiceId: string): string {
  return `/samples/voices/${encodeURIComponent(voiceId)}.wav`;
}

export function useVoiceLibrary() {
  const { track, isPlaying, playTrack, togglePlayPause } = useAudioDock();
  const voicesQuery = useTtsVoices();

  const voices = React.useMemo(
    () => voicesQuery.data ?? [],
    [voicesQuery.data],
  );

  const [search, setSearch] = React.useState('');
  const debouncedSearch = useDebounce(search, 180);
  const [gender, setGender] = React.useState('all');
  const [language, setLanguage] = React.useState('all');

  const uniqueLanguages = React.useMemo(
    () => Array.from(new Set(voices.map((v) => v.languageCode))).sort(),
    [voices],
  );

  const filtered = React.useMemo(() => {
    const q = debouncedSearch.trim().toLowerCase();
    return voices.filter((v) => {
      if (gender !== 'all' && v.gender !== gender) return false;
      if (language !== 'all' && v.languageCode !== language) return false;
      if (
        q &&
        !v.name.toLowerCase().includes(q) &&
        !v.id.toLowerCase().includes(q) &&
        !v.accent.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [voices, debouncedSearch, gender, language]);

  const previewVoice = React.useCallback(
    (voice: Voice) => {
      const trackId = getVoicePreviewTrackId(voice.id);
      if (track?.id === trackId) {
        togglePlayPause();
        return;
      }
      const displayName = voice.name
        ? voice.name.charAt(0).toUpperCase() + voice.name.slice(1)
        : voice.id;
      playTrack({
        id: trackId,
        src: getVoicePreviewUrl(voice.id),
        filename: `voiceone-${voice.id}-preview.wav`,
        title: `${displayName} (${voice.accent})`,
        subtitle: `${MODEL_LABELS.kokoro} · ${voice.languageCode.toUpperCase()} · Studio Preview`,
      });
    },
    [track?.id, togglePlayPause, playTrack],
  );

  return {
    voices,
    filtered,
    uniqueLanguages,
    isLoading: voicesQuery.isLoading,
    error: voicesQuery.error,
    refetch: voicesQuery.refetch,
    search,
    setSearch,
    gender,
    setGender,
    language,
    setLanguage,
    activeTrackId: track?.id ?? null,
    isPlaying,
    previewVoice,
  };
}
