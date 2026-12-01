'use client';

import * as React from 'react';
import { useSearchParams } from 'next/navigation';
import { useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { ttsApi } from '@/lib/api/tts.api';
import { ApiError } from '@/lib/api/api.errors';
import type {
  OmniVoiceAge,
  OmniVoicePitch,
  RateLimitInfo,
  SynthesizeResponse,
  TtsEngine,
} from '@/lib/api/api.types';
import { useAuth } from '@/providers/app-providers';
import { useAudioDock } from '@/providers/audio-dock-provider';
import {
  estimateTokenCost,
  formatEngineLabel,
  formatNumber,
} from '@/lib/utils/format';
import { useBillingUsage } from './use-billing';
import {
  useTtsHealth,
  useTtsHistory,
  useTtsLanguages,
  useTtsVoices,
} from './use-tts-catalog';

export const KOKORO_SUPPORTED_LANGS = new Set([
  'en-us',
  'en-gb',
  'es',
  'fr-fr',
  'it',
  'pt-br',
  'hi',
  'ja',
  'cmn',
]);

export const AGE_OPTIONS: OmniVoiceAge[] = [
  'child',
  'teenager',
  'young adult',
  'middle-aged',
  'elderly',
];

export const PITCH_OPTIONS: OmniVoicePitch[] = [
  'very low pitch',
  'low pitch',
  'moderate pitch',
  'high pitch',
  'very high pitch',
];

export interface OmniPreset {
  label: string;
  gender: 'female' | 'male';
  age: OmniVoiceAge;
  pitch: OmniVoicePitch;
  whisper: boolean;
}

export const OMNI_PRESETS: OmniPreset[] = [
  {
    label: 'Warm Narrator',
    gender: 'female',
    age: 'young adult',
    pitch: 'moderate pitch',
    whisper: false,
  },
  {
    label: 'Deep Storyteller',
    gender: 'male',
    age: 'middle-aged',
    pitch: 'low pitch',
    whisper: false,
  },
  {
    label: 'Clear Presenter',
    gender: 'male',
    age: 'young adult',
    pitch: 'moderate pitch',
    whisper: false,
  },
  {
    label: 'Soft Whisper',
    gender: 'female',
    age: 'young adult',
    pitch: 'low pitch',
    whisper: true,
  },
];

export type GenStage =
  | 'idle'
  | 'preparing'
  | 'generating'
  | 'processing'
  | 'ready'
  | 'failed';

export function useTtsStudio() {
  const searchParams = useSearchParams();
  const queryClient = useQueryClient();
  const { refreshSession } = useAuth();
  const { playTrack } = useAudioDock();

  const healthQuery = useTtsHealth(20_000);
  const voicesQuery = useTtsVoices();
  const languagesQuery = useTtsLanguages();
  const usageQuery = useBillingUsage();
  const historyQuery = useTtsHistory(8);

  const availableEngines = React.useMemo(
    () => healthQuery.data?.engines ?? [],
    [healthQuery.data?.engines],
  );
  const voices = React.useMemo(
    () => voicesQuery.data ?? [],
    [voicesQuery.data],
  );
  const languages = React.useMemo(
    () => languagesQuery.data ?? [],
    [languagesQuery.data],
  );
  const usage = usageQuery.data;

  const [selectedEngine, setEngine] = React.useState<TtsEngine>(
    searchParams.get('engine') === 'omnivoice' ? 'omnivoice' : 'kokoro',
  );
  const engine: TtsEngine =
    availableEngines.length > 0 && !availableEngines.includes(selectedEngine)
      ? availableEngines[0]
      : selectedEngine;

  const [language, setLanguage] = React.useState(
    searchParams.get('language') || 'en-us',
  );
  const [selectedVoice, setVoice] = React.useState(
    searchParams.get('voice') || 'af_heart',
  );
  const [voiceFilter, setVoiceFilter] = React.useState('');
  const [speed, setSpeed] = React.useState(1.0);
  const [text, setText] = React.useState('');

  const [gender, setGender] = React.useState<'female' | 'male'>('female');
  const [age, setAge] = React.useState<OmniVoiceAge>('young adult');
  const [pitch, setPitch] = React.useState<OmniVoicePitch>('moderate pitch');
  const [accent, setAccent] = React.useState('');
  const [whisper, setWhisper] = React.useState(false);
  const [instruct, setInstruct] = React.useState('');

  const [stage, setStage] = React.useState<GenStage>('idle');
  const [error, setError] = React.useState<string | null>(null);
  const [rateLimit, setRateLimit] = React.useState<RateLimitInfo | null>(null);
  const [result, setResult] = React.useState<SynthesizeResponse | null>(null);

  const maxChars = usage?.maxCharsPerRequest ?? 400;
  const remainingChars = usage?.remainingChars ?? 0;

  const costEstimate = React.useMemo(
    () => estimateTokenCost({ charCount: text.trim().length, engine }),
    [text, engine],
  );

  const isOverRequestLimit = text.trim().length > maxChars;
  const isOverMonthlyQuota = usage ? costEstimate.tokens > remainingChars : false;
  const isEngineAvailable =
    Boolean(healthQuery.data?.ready) && availableEngines.includes(engine);
  const isBusy =
    stage === 'preparing' || stage === 'generating' || stage === 'processing';

  const kokoroVoicesForLang = React.useMemo(() => {
    const byLang =
      language === 'auto'
        ? voices
        : voices.filter((v) => v.languageCode === language);
    const pool = byLang.length > 0 ? byLang : voices;
    const q = voiceFilter.trim().toLowerCase();
    if (!q) return pool;
    const filtered = pool.filter(
      (v) =>
        v.name.toLowerCase().includes(q) ||
        v.id.toLowerCase().includes(q) ||
        v.accent.toLowerCase().includes(q),
    );
    return filtered.length > 0 ? filtered : pool;
  }, [voices, language, voiceFilter]);

  const voice =
    engine === 'kokoro' &&
    kokoroVoicesForLang.length > 0 &&
    !kokoroVoicesForLang.some((v) => v.id === selectedVoice)
      ? kokoroVoicesForLang[0].id
      : selectedVoice;

  const estimatedSeconds = React.useMemo(() => {
    const words = text.trim() ? text.trim().split(/\s+/).length : 0;
    if (words === 0) return 0;
    return Math.max(1, Math.round(words / 2.6 / speed));
  }, [text, speed]);

  const usageRatio = Math.min(100, (text.length / Math.max(1, maxChars)) * 100);

  const handleLanguageChange = (nextLang: string) => {
    setLanguage(nextLang);
    if (
      engine === 'kokoro' &&
      nextLang !== 'auto' &&
      !KOKORO_SUPPORTED_LANGS.has(nextLang) &&
      availableEngines.includes('omnivoice')
    ) {
      setEngine('omnivoice');
    }
  };

  const applyPreset = (preset: OmniPreset) => {
    setInstruct('');
    setGender(preset.gender);
    setAge(preset.age);
    setPitch(preset.pitch);
    setWhisper(preset.whisper);
  };

  const loadSample = () => {
    const found =
      languages.find((l) => l.code === language && l.sampleText) ||
      languages.find((l) => l.sampleText);
    if (found?.sampleText) {
      setText(found.sampleText);
    }
  };

  const importTxtFile = async (file: File) => {
    if (!file.name.toLowerCase().endsWith('.txt') && file.type !== 'text/plain') {
      toast.error('Only .txt files are supported.');
      return;
    }
    const content = await file.text();
    setText(content.slice(0, maxChars));
    toast.info(`Imported "${file.name}"`);
  };

  const pasteFromClipboard = async () => {
    try {
      const clip = await navigator.clipboard.readText();
      if (clip) setText((prev) => (prev ? `${prev}\n${clip}` : clip));
    } catch {
      toast.error('Clipboard read permission denied.');
    }
  };

  const generate = async () => {
    if (
      isBusy ||
      !text.trim() ||
      isOverRequestLimit ||
      isOverMonthlyQuota ||
      !isEngineAvailable
    ) {
      return;
    }
    setError(null);
    setStage('preparing');

    try {
      setStage('generating');
      const payload =
        engine === 'kokoro'
          ? {
              text: text.trim(),
              engine: 'kokoro' as const,
              language,
              voice,
              speed,
              source: 'studio' as const,
            }
          : {
              text: text.trim(),
              engine: 'omnivoice' as const,
              language,
              speed,
              gender: instruct.trim() ? undefined : gender,
              age: instruct.trim() ? undefined : age,
              pitch: instruct.trim() ? undefined : pitch,
              accent: instruct.trim() ? undefined : accent.trim() || undefined,
              style:
                !instruct.trim() && whisper ? ('whisper' as const) : undefined,
              instruct: instruct.trim() || undefined,
              source: 'studio' as const,
            };

      const { result: synth, meta } = await ttsApi.synthesize(payload);
      setStage('processing');
      setResult(synth);
      setRateLimit(meta.rateLimit);
      setStage('ready');

      playTrack({
        id: synth.id,
        src: synth.audioUrl,
        filename: synth.filename,
        title: text.trim().slice(0, 72),
        subtitle: `${formatEngineLabel(engine)} · ${language} · ${speed}x`,
      });

      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['billing', 'usage'] }),
        queryClient.invalidateQueries({ queryKey: ['tts', 'history'] }),
        refreshSession(),
      ]);

      const usedTokens = synth.tokensUsed ?? synth.charsUsed;
      toast.success('Speech generated', {
        description: `${formatNumber(usedTokens)} tokens used · ${formatNumber(synth.remainingChars)} remaining`,
      });
    } catch (err) {
      setStage('failed');
      if (err instanceof ApiError) {
        if (err.rateLimit) setRateLimit(err.rateLimit);
        setError(err.message);
      } else {
        setError('Synthesis request failed. Please check the engine status.');
      }
    }
  };

  return {
    health: healthQuery.data,
    availableEngines,
    voices,
    kokoroVoicesForLang,
    languages,
    usage,
    history: historyQuery.data ?? [],
    engine,
    setEngine,
    language,
    setLanguage: handleLanguageChange,
    voice,
    setVoice,
    voiceFilter,
    setVoiceFilter,
    speed,
    setSpeed,
    text,
    setText,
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
    stage,
    error,
    setError,
    rateLimit,
    result,
    maxChars,
    remainingChars,
    costEstimate,
    isOverRequestLimit,
    isOverMonthlyQuota,
    isEngineAvailable,
    isBusy,
    estimatedSeconds,
    usageRatio,
    applyPreset,
    loadSample,
    importTxtFile,
    pasteFromClipboard,
    generate,
  };
}
