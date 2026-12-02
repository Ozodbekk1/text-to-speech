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
const ALLOWED_EXTENSIONS = ['.wav', '.mp3', '.ogg', '.m4a', '.webm', '.aac', '.flac'];
const TARGET_SAMPLE_RATE = 24_000;
const MAX_CLONE_DURATION_SEC = 12;

function encodeMonoWav(samples: Float32Array, sampleRate: number): Blob {
  const numSamples = samples.length;
  const buffer = new ArrayBuffer(44 + numSamples * 2);
  const view = new DataView(buffer);

  const writeStr = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + numSamples * 2, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true); // PCM chunk size
  view.setUint16(20, 1, true); // PCM format
  view.setUint16(22, 1, true); // Mono
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true); // Byte rate
  view.setUint16(32, 2, true); // Block align
  view.setUint16(34, 16, true); // 16-bit
  writeStr(36, 'data');
  view.setUint32(40, numSamples * 2, true);

  let offset = 44;
  for (let i = 0; i < numSamples; i++) {
    const s = Math.max(-1, Math.min(1, samples[i]));
    view.setInt16(offset, s < 0 ? s * 0x8000 : s * 0x7fff, true);
    offset += 2;
  }

  return new Blob([buffer], { type: 'audio/wav' });
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ''));
    reader.onerror = () => reject(new Error('Failed to read audio file.'));
    reader.readAsDataURL(blob);
  });
}

async function convertAudioFileToWavDataUrl(file: File): Promise<string> {
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext: typeof AudioContext })
      .webkitAudioContext;

  if (!AudioCtx || typeof OfflineAudioContext === 'undefined') {
    return blobToDataUrl(file);
  }

  const arrayBuffer = await file.arrayBuffer();
  const ctx = new AudioCtx();
  let decoded: AudioBuffer;
  try {
    decoded = await ctx.decodeAudioData(arrayBuffer.slice(0));
  } finally {
    await ctx.close().catch(() => {});
  }

  const duration = Math.min(decoded.duration, MAX_CLONE_DURATION_SEC);
  const targetLength = Math.max(1, Math.ceil(duration * TARGET_SAMPLE_RATE));
  const offline = new OfflineAudioContext(1, targetLength, TARGET_SAMPLE_RATE);

  const source = offline.createBufferSource();
  source.buffer = decoded;
  source.connect(offline.destination);
  source.start(0, 0, duration);

  const rendered = await offline.startRendering();
  const wavBlob = encodeMonoWav(rendered.getChannelData(0), TARGET_SAMPLE_RATE);
  return blobToDataUrl(wavBlob);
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
      const refAudioBase64 = await convertAudioFileToWavDataUrl(file);
      const speedMode =
        usage?.planId === 'business'
          ? 'turbo'
          : usage?.planId === 'pro'
            ? 'fast'
            : 'standard';
      const { result: synth } = await ttsApi.synthesize({
        engine: 'omnivoice',
        text: targetText.trim(),
        language,
        speedMode,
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
