'use client';

import * as React from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { sfxApi } from '@/lib/api/sfx.api';
import { ApiError } from '@/lib/api/api.errors';
import type {
  GenerateSfxResponse,
  RateLimitInfo,
  SfxEngine,
  SfxPreset,
  SpeedMode,
} from '@/lib/api/api.types';
import { useAuth } from '@/providers/app-providers';
import { useAudioDock } from '@/providers/audio-dock-provider';
import { formatEngineLabel, formatNumber } from '@/lib/utils/format';
import { useBillingUsage } from './use-billing';
import { useTtsHistory } from './use-tts-catalog';

export function useSfxStudio() {
  const queryClient = useQueryClient();
  const { refreshSession } = useAuth();
  const { playTrack } = useAudioDock();

  const healthQuery = useQuery({
    queryKey: ['sfx', 'health'],
    queryFn: () => sfxApi.getHealth(),
    refetchInterval: 20_000,
  });

  const presetsQuery = useQuery({
    queryKey: ['sfx', 'presets'],
    queryFn: () => sfxApi.getPresets(),
    staleTime: 5 * 60 * 1000,
  });

  const usageQuery = useBillingUsage();
  const historyQuery = useTtsHistory(20);

  const engine: SfxEngine = 'audioldm';
  const [prompt, setPrompt] = React.useState(
    'Gentle rain falling on forest leaves with soft distant thunder rumble, high quality ambient recording',
  );
  const [negativePrompt, setNegativePrompt] = React.useState(
    'Low quality, muffled, distorted, static noise',
  );
  const [durationSec, setDurationSec] = React.useState<number>(5.0);
  const [guidanceScale, setGuidanceScale] = React.useState<number>(2.5);
  const [seedInput, setSeedInput] = React.useState<string>('');

  const [generating, setGenerating] = React.useState(false);
  const [elapsedMs, setElapsedMs] = React.useState(0);
  const [error, setError] = React.useState<string | null>(null);
  const [rateLimit, setRateLimit] = React.useState<RateLimitInfo | null>(null);
  const [result, setResult] = React.useState<GenerateSfxResponse | null>(null);

  const usage = usageQuery.data;
  const models = React.useMemo(
    () => healthQuery.data?.models ?? [],
    [healthQuery.data?.models],
  );
  const activeModel = models[0] ?? null;

  const maxAllowedSpeedMode: SpeedMode =
    usage?.planId === 'business'
      ? 'turbo'
      : usage?.planId === 'pro'
        ? 'fast'
        : 'standard';

  const [selectedSpeedMode, setSelectedSpeedMode] =
    React.useState<SpeedMode | null>(null);

  const speedMode: SpeedMode = React.useMemo(() => {
    const rank: Record<SpeedMode, number> = {
      standard: 0,
      fast: 1,
      turbo: 2,
    };
    const desired = selectedSpeedMode ?? maxAllowedSpeedMode;
    return rank[desired] <= rank[maxAllowedSpeedMode]
      ? desired
      : maxAllowedSpeedMode;
  }, [selectedSpeedMode, maxAllowedSpeedMode]);

  React.useEffect(() => {
    if (!generating) return;
    const started = Date.now();
    setElapsedMs(0);
    const interval = window.setInterval(() => {
      setElapsedMs(Date.now() - started);
    }, 100);
    return () => window.clearInterval(interval);
  }, [generating]);

  const tokenCost = React.useMemo(() => {
    const clamped = Math.max(2, Math.min(15, durationSec));
    return Math.max(120, Math.round(clamped * 45));
  }, [durationSec]);

  const remainingTokens = usage?.remainingChars ?? 0;
  const isOverMonthlyQuota = usage ? tokenCost > remainingTokens : false;

  const sfxHistory = React.useMemo(
    () =>
      (historyQuery.data ?? []).filter(
        (item) => item.source === 'sound_fx' || item.language === 'sfx',
      ),
    [historyQuery.data],
  );

  const applyPreset = (preset: SfxPreset) => {
    setPrompt(preset.prompt);
    setDurationSec(Math.max(2, Math.min(15, preset.durationSec)));
  };

  const generate = async () => {
    if (
      generating ||
      !prompt.trim() ||
      isOverMonthlyQuota ||
      (activeModel && !activeModel.installed)
    ) {
      return;
    }

    setError(null);
    setGenerating(true);
    try {
      const parsedSeed =
        seedInput.trim() !== '' && Number.isFinite(Number(seedInput.trim()))
          ? Math.trunc(Number(seedInput.trim()))
          : undefined;

      const { result: gen, meta } = await sfxApi.generate({
        prompt: prompt.trim(),
        engine,
        durationSec,
        guidanceScale,
        negativePrompt: negativePrompt.trim() || undefined,
        seed: parsedSeed,
        speedMode,
      });

      setResult(gen);
      setRateLimit(meta.rateLimit);

      playTrack({
        id: gen.id,
        src: gen.audioUrl,
        filename: gen.filename,
        title: prompt.trim().slice(0, 72),
        subtitle: `${formatEngineLabel(gen.engine)} · ${gen.durationSec}s · ${gen.sampleRate.toLocaleString()} Hz`,
      });

      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['billing', 'usage'] }),
        queryClient.invalidateQueries({ queryKey: ['tts', 'history'] }),
        refreshSession(),
      ]);

      toast.success(
        `Sound generated · ${(gen.generationMs / 1000).toFixed(1)}s`,
        {
          description: `${formatNumber(gen.tokensUsed)} tokens used · ${formatEngineLabel(gen.engine)} · ${formatNumber(gen.remainingChars)} left`,
        },
      );
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.rateLimit) setRateLimit(err.rateLimit);
        setError(err.message);
      } else {
        setError('Sound generation failed. Please check worker status.');
      }
    } finally {
      setGenerating(false);
    }
  };

  return {
    health: healthQuery.data,
    models,
    activeModel,
    presets: presetsQuery.data ?? [],
    usage,
    sfxHistory,
    engine,
    prompt,
    setPrompt,
    negativePrompt,
    setNegativePrompt,
    durationSec,
    setDurationSec,
    guidanceScale,
    setGuidanceScale,
    seedInput,
    setSeedInput,
    speedMode,
    setSpeedMode: setSelectedSpeedMode,
    maxAllowedSpeedMode,
    generating,
    elapsedMs,
    error,
    rateLimit,
    result,
    tokenCost,
    remainingTokens,
    isOverMonthlyQuota,
    applyPreset,
    generate,
  };
}
