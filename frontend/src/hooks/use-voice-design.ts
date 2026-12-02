'use client';

import * as React from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { ttsApi } from '@/lib/api/tts.api';
import { ApiError } from '@/lib/api/api.errors';
import type {
  OmniVoiceAge,
  OmniVoicePitch,
  SynthesizeResponse,
} from '@/lib/api/api.types';
import { useAuth } from '@/providers/app-providers';
import { useAudioDock } from '@/providers/audio-dock-provider';
import {
  estimateTokenCost,
  formatNumber,
  MODEL_LABELS,
} from '@/lib/utils/format';
import { useBillingUsage } from './use-billing';
import { useTtsHealth, useTtsLanguages } from './use-tts-catalog';

export const DESIGN_AGES: OmniVoiceAge[] = [
  'child',
  'teenager',
  'young adult',
  'middle-aged',
  'elderly',
];

export const DESIGN_PITCHES: OmniVoicePitch[] = [
  'very low pitch',
  'low pitch',
  'moderate pitch',
  'high pitch',
  'very high pitch',
];

export const DESIGN_ACCENT_PRESETS = [
  'none',
  'american accent',
  'british accent',
  'australian accent',
  'indian accent',
  'canadian accent',
];

export function useVoiceDesign() {
  const queryClient = useQueryClient();
  const { refreshSession } = useAuth();
  const { playTrack } = useAudioDock();

  const healthQuery = useTtsHealth();
  const languagesQuery = useTtsLanguages();
  const usageQuery = useBillingUsage();

  const [mode, setMode] = React.useState<'structured' | 'prompt'>('structured');
  const [gender, setGender] = React.useState<'female' | 'male'>('female');
  const [age, setAge] = React.useState<OmniVoiceAge>('young adult');
  const [pitch, setPitch] = React.useState<OmniVoicePitch>('moderate pitch');
  const [accent, setAccent] = React.useState('none');
  const [whisper, setWhisper] = React.useState(false);
  const [instruct, setInstruct] = React.useState(
    'female, young adult, warm moderate pitch, british accent',
  );
  const [language, setLanguage] = React.useState('en-us');
  const [speed, setSpeed] = React.useState(1.0);
  const [text, setText] = React.useState(
    `Hello! This voice was sculpted directly inside Voiceone Voice Design using ${MODEL_LABELS.omnivoice}.`,
  );

  const [generating, setGenerating] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [result, setResult] = React.useState<SynthesizeResponse | null>(null);

  const omniAvailable =
    Boolean(healthQuery.data?.ready) &&
    Boolean(healthQuery.data?.engines.includes('omnivoice'));
  const usage = usageQuery.data;
  const maxChars = usage?.maxCharsPerRequest ?? 400;
  const remainingTokens = usage?.remainingChars ?? 0;

  const costEstimate = React.useMemo(
    () => estimateTokenCost({ charCount: text.trim().length, engine: 'omnivoice' }),
    [text],
  );
  const isOverRequestLimit = text.trim().length > maxChars;
  const isOverMonthlyQuota = usage ? costEstimate.tokens > remainingTokens : false;

  const cleanAccent = accent === 'none' ? '' : accent.trim();

  const composedPreview = React.useMemo(() => {
    if (mode === 'prompt') return instruct.trim() || '(no instruction)';
    const parts: string[] = [gender, age, pitch];
    if (whisper) parts.push('whisper');
    if (cleanAccent) parts.push(cleanAccent);
    return parts.join(', ');
  }, [mode, instruct, gender, age, pitch, whisper, cleanAccent]);

  const generate = async () => {
    if (
      generating ||
      !text.trim() ||
      !omniAvailable ||
      isOverRequestLimit ||
      isOverMonthlyQuota
    ) {
      return;
    }
    setError(null);
    setGenerating(true);
    try {
      const { result: synth } = await ttsApi.synthesize(
        mode === 'prompt'
          ? {
              engine: 'omnivoice',
              text: text.trim(),
              language,
              speed,
              emotion: 'auto',
              autoEmotion: true,
              instruct: instruct.trim() || undefined,
              source: 'voice_design',
            }
          : {
              engine: 'omnivoice',
              text: text.trim(),
              language,
              speed,
              emotion: 'auto',
              autoEmotion: true,
              gender,
              age,
              pitch,
              accent: cleanAccent || undefined,
              style: whisper ? 'whisper' : undefined,
              source: 'voice_design',
            },
      );
      setResult(synth);
      playTrack({
        id: synth.id,
        src: synth.audioUrl,
        filename: synth.filename,
        title: `Voice Design · ${composedPreview}`,
        subtitle: `${MODEL_LABELS.omnivoice} · ${language}`,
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
      toast.success(`Designed voice generated${renderedSec}`, {
        description: `${formatNumber(usedTokens)} tokens used · ${synth.speedLabel ?? 'Standard Speed'} · ${formatNumber(synth.remainingChars)} left`,
      });
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : 'Voice Design synthesis failed.',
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
    composedPreview,
    mode,
    setMode,
    gender,
    setGender,
    age,
    setAge,
    pitch,
    setPitch,
    accent,
    setAccent,
    whisper,
    setWhisper,
    instruct,
    setInstruct,
    language,
    setLanguage,
    speed,
    setSpeed,
    text,
    setText,
    generating,
    error,
    result,
    generate,
  };
}
