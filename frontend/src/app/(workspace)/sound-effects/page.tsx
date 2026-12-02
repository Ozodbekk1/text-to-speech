'use client';

import * as React from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  ChevronDown,
  Download,
  KeyRound,
  Loader2,
  Lock,
  SlidersHorizontal,
  Trash2,
  Volume2,
  Wand2,
} from 'lucide-react';
import { useSfxStudio } from '@/hooks/use-sfx-studio';
import type { SfxEngine, SpeedMode } from '@/lib/api/api.types';
import { AudioClipRow } from '@/components/audio/AudioClipRow';
import {
  GenerateActionButton,
  GeneratingStatusInline,
} from '@/components/audio/GenerateSpeechButton';
import { WaveformPlayer } from '@/components/audio/WaveformPlayer';
import {
  ErrorBanner,
  PageLoadingSkeleton,
} from '@/components/common/FeedbackBlocks';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Progress } from '@/components/ui/progress';
import { Slider } from '@/components/ui/slider';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Textarea } from '@/components/ui/textarea';
import {
  MODEL_LABELS,
  formatDateTime,
  formatEngineLabel,
  formatEngineList,
  formatNumber,
  maskModelLabels,
} from '@/lib/utils/format';
import { cn } from '@/lib/utils';

function SoundEffectsContent() {
  const sfx = useSfxStudio();
  const [showAdvanced, setShowAdvanced] = React.useState(false);
  const [activeCategory, setActiveCategory] = React.useState<string>('All');

  const categories = React.useMemo(() => {
    const set = new Set<string>();
    for (const p of sfx.presets) set.add(p.category);
    return ['All', ...Array.from(set)];
  }, [sfx.presets]);

  const visiblePresets = React.useMemo(() => {
    if (activeCategory === 'All') return sfx.presets.slice(0, 6);
    return sfx.presets.filter((p) => p.category === activeCategory);
  }, [sfx.presets, activeCategory]);

  const stableModel = sfx.models.find((m) => m.id === 'stable_audio');
  const needsMusicSetup =
    sfx.engine === 'stable_audio' && stableModel && !stableModel.installed;

  const promptRatio = Math.min(100, (sfx.prompt.length / 500) * 100);

  return (
    <div className="space-y-6">
      {/* Clean Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight sm:text-3xl">
            Sound FX &amp; Music
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Create realistic sound effects, ambient soundscapes, and studio musical loops.
          </p>
        </div>

        <Badge variant={sfx.health?.ready ? 'secondary' : 'outline'}>
          {sfx.health?.ready
            ? formatEngineList(
                sfx.health.engines.length > 0 ? sfx.health.engines : ['audioldm'],
                ' + ',
              )
            : 'Warming up...'}
        </Badge>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Main Prompt Composer */}
        <div className="space-y-5 lg:col-span-8">
          <Card className="overflow-hidden">
            <CardHeader className="flex-row items-center justify-between gap-2 border-b bg-muted/25 py-2.5">
              <span className="text-xs font-medium text-muted-foreground">
                Describe any sound, atmosphere, or beat
              </span>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => sfx.setPrompt('')}
                disabled={!sfx.prompt}
                className="text-muted-foreground hover:text-foreground"
              >
                <Trash2 className="size-3.5" />
                Clear
              </Button>
            </CardHeader>

            <CardContent className="pt-4">
              <form
                aria-label="Sound generation form"
                onSubmit={(e) => {
                  e.preventDefault();
                  sfx.generate();
                }}
                className="space-y-4"
              >
                <Textarea
                  id="sfx-prompt"
                  name="prompt"
                  aria-label="Sound or music prompt"
                  required
                  maxLength={500}
                  value={sfx.prompt}
                  onChange={(e) => sfx.setPrompt(e.target.value)}
                  onKeyDown={(e) => {
                    if (
                      !e.nativeEvent.isComposing &&
                      (e.ctrlKey || e.metaKey) &&
                      e.key === 'Enter'
                    ) {
                      e.preventDefault();
                      sfx.generate();
                    }
                  }}
                  placeholder="e.g. Warm lo-fi piano loop with gentle rain, or cinematic thunder rolling across mountains..."
                  className="min-h-[180px] resize-y text-base leading-relaxed"
                />

                <div className="space-y-1.5">
                  {sfx.generating ? (
                    <div
                      aria-hidden="true"
                      className="h-1.5 w-full overflow-hidden rounded-full bg-primary/15"
                    >
                      <div className="vf-gen-shimmer h-full w-2/5 rounded-full bg-gradient-to-r from-cyan-400 via-emerald-400 to-cyan-400" />
                    </div>
                  ) : (
                    <Progress value={promptRatio} className="h-1.5" />
                  )}
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
                    <span>
                      {sfx.prompt.length} / 500 chars · {sfx.durationSec.toFixed(1)}s clip
                    </span>
                    <span
                      className={
                        sfx.isOverMonthlyQuota
                          ? 'font-semibold text-destructive'
                          : ''
                      }
                    >
                      ~{formatNumber(sfx.tokenCost)} tokens ·{' '}
                      {formatNumber(sfx.remainingTokens)} left
                    </span>
                  </div>
                </div>

                {sfx.isOverMonthlyQuota && (
                  <Alert variant="destructive">
                    <AlertTriangle className="size-4" />
                    <AlertDescription className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span>
                        Requires {formatNumber(sfx.tokenCost)} tokens, but only{' '}
                        {formatNumber(sfx.remainingTokens)} left.
                      </span>
                      <Button
                        variant="outline"
                        size="xs"
                        render={<Link href="/billing" />}
                      >
                        Upgrade
                      </Button>
                    </AlertDescription>
                  </Alert>
                )}

                {sfx.error && (
                  <ErrorBanner title="Generation failed" message={sfx.error} />
                )}

                <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                  {sfx.generating ? (
                    <GeneratingStatusInline elapsedMs={sfx.elapsedMs} />
                  ) : (
                    <span className="text-xs text-muted-foreground">
                      Ctrl + Enter to generate
                    </span>
                  )}

                  <GenerateActionButton
                    type="submit"
                    isGenerating={sfx.generating}
                    disabled={
                      sfx.generating ||
                      !sfx.prompt.trim() ||
                      sfx.isOverMonthlyQuota ||
                      Boolean(needsMusicSetup)
                    }
                    label="Generate Sound"
                    generatingLabel="Generating..."
                  />
                </div>
              </form>
            </CardContent>
          </Card>

          {sfx.result && (
            <WaveformPlayer
              src={sfx.result.audioUrl}
              filename={sfx.result.filename}
              subtitle={`${formatEngineLabel(sfx.result.engine)} · ${sfx.result.durationSec}s · ${sfx.result.sampleRate.toLocaleString()} Hz WAV · ${(sfx.result.generationMs / 1000).toFixed(1)}s`}
              title={sfx.prompt.trim().slice(0, 72) || sfx.result.filename}
            />
          )}

          {/* Compact 1-Click Inspiration Presets */}
          {sfx.presets.length > 0 && (
            <Card>
              <CardHeader className="flex-row flex-wrap items-center justify-between gap-2 pb-3">
                <CardTitle className="flex items-center gap-1.5 text-sm font-semibold">
                  <Wand2 aria-hidden="true" className="size-4 text-primary" />
                  Quick Presets
                </CardTitle>
                <div className="flex flex-wrap items-center gap-1">
                  {categories.map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setActiveCategory(cat)}
                      className={cn(
                        'rounded-md px-2.5 py-1 text-xs font-medium transition-colors',
                        activeCategory === cat
                          ? 'bg-primary/15 text-primary'
                          : 'text-muted-foreground hover:bg-muted hover:text-foreground',
                      )}
                    >
                      {cat}
                    </button>
                  ))}
                </div>
              </CardHeader>
              <CardContent>
                <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                  {visiblePresets.map((preset) => (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => sfx.applyPreset(preset)}
                      className="flex flex-col items-start gap-1 rounded-xl border border-border/80 bg-muted/20 p-3 text-left transition-colors hover:border-primary/45 hover:bg-primary/8"
                    >
                      <span className="text-xs font-semibold text-foreground">
                        {preset.title}
                      </span>
                      <span className="line-clamp-2 text-[11px] leading-snug text-muted-foreground">
                        {preset.prompt}
                      </span>
                      <span className="mt-1 font-mono text-[10px] text-primary">
                        {preset.durationSec}s ·{' '}
                        {formatEngineLabel(preset.recommendedEngine)}
                      </span>
                    </button>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}
        </div>

        {/* Clean Sound Settings Sidebar */}
        <div className="space-y-4 lg:col-span-4">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Sound Settings</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {/* 1. Model */}
              <div className="space-y-1.5">
                <Label className="text-xs text-muted-foreground">Model</Label>
                <Tabs
                  value={sfx.engine}
                  onValueChange={(val) => sfx.setEngine(val as SfxEngine)}
                >
                  <TabsList className="grid w-full grid-cols-2">
                    <TabsTrigger value="audioldm" className="text-xs">
                      {MODEL_LABELS.audioldm}
                    </TabsTrigger>
                    <TabsTrigger value="stable_audio" className="text-xs">
                      {MODEL_LABELS.stable_audio}
                    </TabsTrigger>
                  </TabsList>
                </Tabs>
                <p className="text-[11px] leading-snug text-muted-foreground">
                  {sfx.engine === 'stable_audio'
                    ? '44.1 kHz stereo musical loops, beats & studio instruments (up to 11s).'
                    : 'Realistic sound effects, foley, weather & ambient textures (up to 15s).'}
                </p>
              </div>

              {/* Inline activation if Voiceone Music weights aren't installed yet */}
              {needsMusicSetup && (
                <form
                  aria-label="Activate Voiceone Music"
                  onSubmit={(e) => {
                    e.preventDefault();
                    sfx.downloadModel('stable_audio');
                  }}
                  className="space-y-2.5 rounded-xl border border-amber-500/35 bg-amber-500/5 p-3"
                >
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
                    <KeyRound className="size-3.5 text-amber-500" />
                    Activate {MODEL_LABELS.stable_audio}
                  </div>
                  <p className="text-[11px] leading-snug text-muted-foreground">
                    {sfx.health?.hfTokenConfigured
                      ? 'Access token is ready — click below to download and enable locally.'
                      : 'Enter your model access token to download and enable locally.'}
                  </p>
                  {!sfx.health?.hfTokenConfigured && (
                    <Input
                      id="sfx-hf-token"
                      name="hf_token"
                      type="password"
                      value={sfx.hfTokenInput}
                      onChange={(e) => sfx.setHfTokenInput(e.target.value)}
                      placeholder="Access token..."
                      autoComplete="off"
                      spellCheck={false}
                      className="h-8 text-xs"
                    />
                  )}
                  <Button
                    type="submit"
                    size="sm"
                    className="w-full"
                    disabled={
                      sfx.downloading ||
                      (!sfx.hfTokenInput.trim() && !sfx.health?.hfTokenConfigured)
                    }
                  >
                    {sfx.downloading ? (
                      <>
                        <Loader2 className="size-3.5 animate-spin" />
                        Downloading...
                      </>
                    ) : (
                      <>
                        <Download className="size-3.5" />
                        Download &amp; Activate
                      </>
                    )}
                  </Button>
                </form>
              )}

              {/* 2. Duration */}
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <Label className="text-muted-foreground">Duration</Label>
                  <span className="font-mono font-medium tabular-nums">
                    {sfx.durationSec.toFixed(1)}s
                  </span>
                </div>
                <Slider
                  min={sfx.activeModel?.minDurationSec ?? 2.0}
                  max={sfx.activeModel?.maxDurationSec ?? 15.0}
                  step={0.5}
                  value={[sfx.durationSec]}
                  onValueChange={(val) => {
                    const next = Array.isArray(val) ? val[0] : val;
                    if (typeof next === 'number') sfx.setDurationSec(next);
                  }}
                  aria-label="Clip duration in seconds"
                />
              </div>

              {/* 3. Collapsible Advanced Controls */}
              <div className="border-t pt-3">
                <button
                  type="button"
                  onClick={() => setShowAdvanced((v) => !v)}
                  aria-expanded={showAdvanced}
                  className="flex w-full items-center justify-between rounded-md py-1 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground"
                >
                  <span className="inline-flex items-center gap-1.5">
                    <SlidersHorizontal className="size-3.5" />
                    Advanced Controls
                  </span>
                  <ChevronDown
                    className={cn(
                      'size-3.5 transition-transform duration-150',
                      showAdvanced && 'rotate-180',
                    )}
                  />
                </button>

                {showAdvanced && (
                  <div className="mt-3 space-y-3.5 border-t pt-3">
                    {sfx.engine === 'audioldm' && (
                      <div className="space-y-1">
                        <Label htmlFor="sfx-neg-prompt" className="text-xs">
                          Avoid in Audio
                        </Label>
                        <Input
                          id="sfx-neg-prompt"
                          name="negative_prompt"
                          value={sfx.negativePrompt}
                          onChange={(e) => sfx.setNegativePrompt(e.target.value)}
                          placeholder="Low quality, muffled, noise..."
                          className="text-xs"
                        />
                      </div>
                    )}

                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <Label>Prompt Adherence</Label>
                        <span className="font-mono tabular-nums">
                          {sfx.guidanceScale.toFixed(1)}
                        </span>
                      </div>
                      <Slider
                        min={0.5}
                        max={8.0}
                        step={0.5}
                        value={[sfx.guidanceScale]}
                        onValueChange={(val) => {
                          const next = Array.isArray(val) ? val[0] : val;
                          if (typeof next === 'number')
                            sfx.setGuidanceScale(next);
                        }}
                        aria-label="Prompt adherence"
                      />
                    </div>

                    <div className="space-y-1">
                      <Label htmlFor="sfx-seed" className="text-xs">
                        Seed (optional)
                      </Label>
                      <Input
                        id="sfx-seed"
                        type="text"
                        inputMode="numeric"
                        pattern="[0-9]*"
                        value={sfx.seedInput}
                        onChange={(e) =>
                          sfx.setSeedInput(e.target.value.replace(/[^0-9]/g, ''))
                        }
                        placeholder="Random each run"
                        className="text-xs"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <Label className="text-xs">Generation Queue</Label>
                      <Tabs
                        value={sfx.speedMode}
                        onValueChange={(val) =>
                          sfx.setSpeedMode(val as SpeedMode)
                        }
                      >
                        <TabsList className="grid w-full grid-cols-3">
                          <TabsTrigger value="standard" className="text-xs">
                            Standard
                          </TabsTrigger>
                          <TabsTrigger
                            value="fast"
                            disabled={sfx.maxAllowedSpeedMode === 'standard'}
                            className="gap-1 text-xs"
                          >
                            {sfx.maxAllowedSpeedMode === 'standard' && (
                              <Lock className="size-3 opacity-70" />
                            )}
                            Fast
                          </TabsTrigger>
                          <TabsTrigger
                            value="turbo"
                            disabled={sfx.maxAllowedSpeedMode !== 'turbo'}
                            className="gap-1 text-xs"
                          >
                            {sfx.maxAllowedSpeedMode !== 'turbo' && (
                              <Lock className="size-3 opacity-70" />
                            )}
                            Turbo
                          </TabsTrigger>
                        </TabsList>
                      </Tabs>
                    </div>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Recent Clips */}
      {sfx.sfxHistory.length > 0 && (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 font-display text-lg font-semibold">
              <Volume2 aria-hidden="true" className="size-4 text-primary" />
              Recent Clips
            </h2>
            <Button variant="outline" size="sm" render={<Link href="/history" />}>
              All History
            </Button>
          </div>
          <div className="space-y-2">
            {sfx.sfxHistory.slice(0, 6).map((item) => (
              <AudioClipRow
                key={item.id}
                id={item.id}
                src={item.audioUrl}
                filename={item.filename}
                title={item.textPreview}
                meta={
                  <>
                    <Badge variant="secondary">
                      {maskModelLabels(item.voice)}
                    </Badge>
                    <span>
                      {formatNumber(item.tokensUsed ?? item.charCount)} tokens
                    </span>
                    <span>·</span>
                    <span>{formatDateTime(item.createdAt)}</span>
                  </>
                }
              />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

export default function SoundEffectsPage() {
  return (
    <React.Suspense fallback={<PageLoadingSkeleton />}>
      <SoundEffectsContent />
    </React.Suspense>
  );
}
