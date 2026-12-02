'use client';

import * as React from 'react';
import Link from 'next/link';
import { ArrowRight, Play, Sparkles, Volume2 } from 'lucide-react';
import {
  LANDING_VOICE_SAMPLES,
  type LandingVoiceSample,
} from '@/lib/data/landing-samples';
import { WaveformPlayer } from '@/components/audio/WaveformPlayer';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { MODEL_LABELS } from '@/lib/utils/format';
import { cn } from '@/lib/utils';

type ModelFilter = 'all' | 'omnivoice' | 'kokoro';

export function LandingSamples() {
  const [filter, setFilter] = React.useState<ModelFilter>('all');
  const [selectedId, setSelectedId] = React.useState<string>(
    LANDING_VOICE_SAMPLES[0].id,
  );
  const [playTrigger, setPlayTrigger] = React.useState<number>(0);

  const visibleSamples = React.useMemo(() => {
    if (filter === 'all') return LANDING_VOICE_SAMPLES;
    return LANDING_VOICE_SAMPLES.filter((s) => s.engineKey === filter);
  }, [filter]);

  const activeSample: LandingVoiceSample = React.useMemo(() => {
    return (
      visibleSamples.find((s) => s.id === selectedId) ??
      LANDING_VOICE_SAMPLES.find((s) => s.id === selectedId) ??
      LANDING_VOICE_SAMPLES[0]
    );
  }, [selectedId, visibleSamples]);

  const handleSelectAndPlay = (sample: LandingVoiceSample) => {
    setSelectedId(sample.id);
    setPlayTrigger((n) => n + 1);
  };

  return (
    <section
      id="samples"
      className="relative mx-auto max-w-6xl px-4 py-24 sm:px-6 lg:px-8"
    >
      <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
        <div className="max-w-xl">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-primary">
            Live Audio Showcase
          </p>
          <h2 className="mt-2.5 font-display text-3xl font-bold tracking-tight sm:text-4xl">
            Hear the difference in{' '}
            <span className="voiceone-gradient-text">every syllable</span>
          </h2>
          <p className="mt-2.5 text-sm leading-relaxed text-muted-foreground sm:text-base">
            Click any language below to preview uncompressed 24 kHz studio output — zero sign-up needed.
          </p>
        </div>

        <Tabs
          value={filter}
          onValueChange={(val) => setFilter(val as ModelFilter)}
        >
          <TabsList>
            <TabsTrigger value="all">
              All ({LANDING_VOICE_SAMPLES.length})
            </TabsTrigger>
            <TabsTrigger value="omnivoice">{MODEL_LABELS.omnivoice}</TabsTrigger>
            <TabsTrigger value="kokoro">{MODEL_LABELS.kokoro}</TabsTrigger>
          </TabsList>
        </Tabs>
      </div>

      {/* Unified Interactive Studio Deck */}
      <Card className="mt-8 overflow-hidden border-primary/25 bg-gradient-to-br from-primary/6 via-card to-emerald-500/6 shadow-xl">
        <CardContent className="space-y-6 p-6 sm:p-8">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3.5">
              <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl border border-primary/25 bg-primary/10 text-primary">
                <Volume2 className="size-5" />
              </span>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="font-display text-lg font-semibold">
                    {activeSample.language} · {activeSample.title}
                  </h3>
                  <Badge
                    variant="secondary"
                    className="border border-primary/20 bg-primary/10 text-xs text-primary"
                  >
                    {activeSample.modelLabel}
                  </Badge>
                </div>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  {activeSample.persona} · {activeSample.category}
                </p>
              </div>
            </div>

            <Button
              size="sm"
              className="voiceone-gradient-cta border-0 font-semibold"
              render={<Link href="/register" />}
            >
              <Sparkles className="size-3.5" />
              Try in Studio
              <ArrowRight className="size-3.5" />
            </Button>
          </div>

          <blockquote className="rounded-xl border border-border/70 bg-background/70 px-5 py-4 text-sm leading-relaxed text-foreground sm:text-base">
            &ldquo;{activeSample.script}&rdquo;
          </blockquote>

          <WaveformPlayer
            src={activeSample.src}
            filename={activeSample.filename}
            title={`${activeSample.language} · ${activeSample.title}`}
            subtitle={`${activeSample.modelLabel} · 24 kHz WAV`}
            autoPlayTrigger={playTrigger}
          />

          {/* Compact interactive language selector strip */}
          <div className="grid gap-2.5 pt-2 sm:grid-cols-2 lg:grid-cols-3">
            {visibleSamples.map((sample) => {
              const isSelected = sample.id === activeSample.id;
              return (
                <button
                  key={sample.id}
                  type="button"
                  onClick={() => handleSelectAndPlay(sample)}
                  className={cn(
                    'group flex items-center justify-between gap-3 rounded-xl border px-3.5 py-3 text-left transition-all',
                    isSelected
                      ? 'border-primary/60 bg-primary/12 shadow-sm'
                      : 'border-border/70 bg-background/60 hover:border-primary/35 hover:bg-background',
                  )}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-primary">
                        {sample.languageCode}
                      </span>
                      <span className="truncate text-sm font-semibold text-foreground">
                        {sample.language}
                      </span>
                    </div>
                    <p className="mt-0.5 truncate text-xs text-muted-foreground">
                      {sample.category} · {sample.modelLabel}
                    </p>
                  </div>
                  <span
                    className={cn(
                      'flex size-8 shrink-0 items-center justify-center rounded-full border transition-colors',
                      isSelected
                        ? 'voiceone-gradient-cta border-0'
                        : 'border-border bg-muted/40 text-muted-foreground group-hover:border-primary/40 group-hover:text-primary',
                    )}
                  >
                    <Play className="size-3.5 fill-current" />
                  </span>
                </button>
              );
            })}
          </div>
        </CardContent>
      </Card>
    </section>
  );
}
