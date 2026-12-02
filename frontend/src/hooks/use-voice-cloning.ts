'use client';

import * as React from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { ttsApi } from '@/lib/api/tts.api';
import { ApiError } from '@/lib/api/api.errors';
import type { SynthesizeResponse } from '@/lib/api/api.types';
import { useAuth } from '@/providers/app-providers';
import { useAudioDock } from '@/providers/audio-dock-provider';
import {
  estimateTokenCost,
  formatNumber,
  MODEL_LABELS,
} from '@/lib/utils/format';
import { useBillingUsage } from './use-billing';
import { useTtsHealth, useTtsLanguages } from './use-tts-catalog';

const MAX_AUDIO_BYTES = 16 * 1024 * 1024;
const ALLOWED_EXTENSIONS = ['.wav', '.mp3', '.ogg', '.m4a', '.webm'];

function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ''));
    reader.onerror = () => reject(new Error('Failed to read audio file.'));
    reader.readAsDataURL(file);
  });
}

export function useVoiceCloning() {
  const queryClient = useQueryClient();
  const { refreshSession } = useAuth();
  const { playTrack } = useAudioDock();

  const healthQuery = useTtsHealth();
  const languagesQuery = useTtsLanguages();
  const usageQuery = useBillingUsage();

  const [file, setFile] = React.useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = React.useState<string | null>(null);
  const [dragActive, setDragActive] = React.useState(false);
  const [refText, setRefText] = React.useState('');
  const [targetText, setTargetText] = React.useState('');
  const [language, setLanguage] = React.useState('auto');
  const [consent, setConsent] = React.useState(false);

  const [generating, setGenerating] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [result, setResult] = React.useState<SynthesizeResponse | null>(null);

  React.useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const omniAvailable =
    Boolean(healthQuery.data?.ready) &&
    Boolean(healthQuery.data?.engines.includes('omnivoice'));
  const usage = usageQuery.data;
  const maxChars = usage?.maxCharsPerRequest ?? 400;
  const remainingTokens = usage?.remainingChars ?? 0;

  const costEstimate = React.useMemo(
    () =>
      estimateTokenCost({
        charCount: targetText.trim().length,
        engine: 'omnivoice',
        isCloning: true,
      }),
    [targetText],
  );
  const isOverRequestLimit = targetText.trim().length > maxChars;
  const isOverMonthlyQuota = usage ? costEstimate.tokens > remainingTokens : false;

  const acceptFile = (incoming: File) => {
    setError(null);
    const lower = incoming.name.toLowerCase();
    const validExt = ALLOWED_EXTENSIONS.some((ext) => lower.endsWith(ext));
    if (!validExt && !incoming.type.startsWith('audio/')) {
      setError(
        `Unsupported audio format. Accepted formats: ${ALLOWED_EXTENSIONS.join(', ')}.`,
      );
      return;
    }
    if (incoming.size > MAX_AUDIO_BYTES) {
      setError(
        'Audio file exceeds the 16 MB limit (required to stay within the 25 MB Base64 JSON payload limit).',
      );
      return;
    }
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setFile(incoming);
    setPreviewUrl(URL.createObjectURL(incoming));
  };

  const clearFile = () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setFile(null);
    setPreviewUrl(null);
  };

  const generate = async () => {
    if (
      generating ||
      !file ||
      !targetText.trim() ||
      !consent ||
      !omniAvailable ||
      isOverRequestLimit ||
      isOverMonthlyQuota
    ) {
      return;
    }
    setError(null);
    setGenerating(true);

    try {
      const refAudioBase64 = await fileToDataUrl(file);
      const { result: synth } = await ttsApi.synthesize({
        engine: 'omnivoice',
        text: targetText.trim(),
        language,
        emotion: 'auto',
        autoEmotion: true,
        refAudioBase64,
        refText: refText.trim() || undefined,
        source: 'voice_cloning',
      });
      setResult(synth);
      playTrack({
        id: synth.id,
        src: synth.audioUrl,
        filename: synth.filename,
        title: targetText.trim().slice(0, 72),
        subtitle: `Cloned via ${MODEL_LABELS.omnivoice} · ${language}`,
      });
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['billing', 'usage'] }),
        queryClient.invalidateQueries({ queryKey: ['tts', 'history'] }),
        refreshSession(),
      ]);
      const usedTokens = synth.tokensUsed ?? synth.charsUsed;
      const renderedSec = synth.generationMs
        ? ` · ${(synth.generationMs / 1000).toFixed(1)}s`
        : '';
      toast.success(`Cloned speech generated${renderedSec}`, {
        description: `${formatNumber(usedTokens)} tokens used · ${synth.speedLabel ?? 'Standard Speed'} · ${formatNumber(synth.remainingChars)} left`,
      });
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : 'Voice cloning synthesis failed.',
      );
    } finally {
      setGenerating(false);
    }
  };

  return {
    languages: languagesQuery.data ?? [],
    omniAvailable,
    usage,
    maxChars,
    remainingTokens,
    costEstimate,
    isOverRequestLimit,
    isOverMonthlyQuota,
    file,
    previewUrl,
    dragActive,
    setDragActive,
    refText,
    setRefText,
    targetText,
    setTargetText,
    language,
    setLanguage,
    consent,
    setConsent,
    generating,
    error,
    result,
    acceptFile,
    clearFile,
    generate,
  };
}
