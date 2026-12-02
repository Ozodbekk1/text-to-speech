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

  const [engine, setEngine] = React.useState<SfxEngine>('audioldm');
  const [prompt, setPrompt] = React.useState(
    'Gentle rain falling on forest leaves with soft distant thunder rumble, high quality ambient recording',
  );
  const [negativePrompt, setNegativePrompt] = React.useState(
    'Low quality, muffled, distorted, static noise',
  );
  const [durationSec, setDurationSec] = React.useState<number>(5.0);
  const [guidanceScale, setGuidanceScale] = React.useState<number>(2.5);
  const [seedInput, setSeedInput] = React.useState<string>('');
  const [hfTokenInput, setHfTokenInput] = React.useState<string>('');
  const [downloading, setDownloading] = React.useState(false);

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

  const activeModel = React.useMemo(
    () => models.find((m) => m.id === engine) ?? null,
    [models, engine],
  );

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
    if (!activeModel) return;
    setDurationSec((prev) =>
      Math.max(
        activeModel.minDurationSec,
        Math.min(activeModel.maxDurationSec, prev),
      ),
    );
    if (engine === 'stable_audio') {
      setGuidanceScale(1.0);
    } else if (guidanceScale === 1.0) {
      setGuidanceScale(2.5);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [engine, activeModel?.id]);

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
    const clamped = Math.max(1, Math.min(15, durationSec));
    return engine === 'stable_audio'
      ? Math.max(160, Math.round(clamped * 60))
      : Math.max(120, Math.round(clamped * 45));
  }, [engine, durationSec]);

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
    const targetInstalled = models.find(
      (m) => m.id === preset.recommendedEngine,
    )?.installed;
    const chosenEngine = targetInstalled ? preset.recommendedEngine : 'audioldm';
    setEngine(chosenEngine);
    setDurationSec(preset.durationSec);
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
        negativePrompt:
          engine === 'audioldm' ? negativePrompt.trim() || undefined : undefined,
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

  const downloadModel = async (target: 'audioldm' | 'stable_audio') => {
    if (downloading) return;
    setError(null);
    setDownloading(true);
    try {
      const res = await sfxApi.downloadModel({
        model: target,
        hfToken: hfTokenInput.trim() || undefined,
        saveToken: true,
      });
      await queryClient.invalidateQueries({ queryKey: ['sfx', 'health'] });
      setHfTokenInput('');
      toast.success(res.message);
    } catch (err) {
      const msg =
        err instanceof ApiError
          ? err.message
          : 'Failed to download model from Hugging Face.';
      setError(msg);
      toast.error('Model download failed', { description: msg });
    } finally {
      setDownloading(false);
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
    setEngine,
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
    hfTokenInput,
    setHfTokenInput,
    downloading,
    downloadModel,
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
