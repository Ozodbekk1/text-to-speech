'use client';

import * as React from 'react';
import Link from 'next/link';
import { ArrowRight, AudioWaveform, Globe2, Play, Sparkles, Volume2 } from 'lucide-react';
import {
  LANDING_VOICE_SAMPLES,
  type LandingVoiceSample,
} from '@/lib/data/landing-samples';
import { WaveformPlayer } from '@/components/audio/WaveformPlayer';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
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
      className="relative mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8"
    >
      <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
        <div className="max-w-2xl">
          <Badge variant="outline" className="border-primary/30 text-primary">
            <AudioWaveform className="size-3" />
            Studio Audio Showcase
          </Badge>
          <h2 className="mt-3 font-display text-3xl font-bold tracking-tight sm:text-4xl">
            Hear what{' '}
            <span className="voiceone-gradient-text">Voiceone</span> sounds
            like across languages
          </h2>
          <p className="mt-2.5 text-sm leading-relaxed text-muted-foreground sm:text-base">
            Every clip below was synthesized directly by Voiceone in uncompressed 24 kHz WAV clarity. Select any language to listen instantly—no account required.
          </p>
        </div>

        <Tabs
          value={filter}
          onValueChange={(val) => setFilter(val as ModelFilter)}
        >
          <TabsList>
            <TabsTrigger value="all">All (6)</TabsTrigger>
            <TabsTrigger value="omnivoice">{MODEL_LABELS.omnivoice}</TabsTrigger>
            <TabsTrigger value="kokoro">{MODEL_LABELS.kokoro}</TabsTrigger>
          </TabsList>
        </Tabs>
      </div>

      {/* Featured Active Sample Deck */}
      <Card className="mt-8 overflow-hidden border-primary/25 bg-gradient-to-br from-primary/8 via-card to-emerald-500/8 shadow-lg backdrop-blur-sm">
        <CardHeader className="flex-row flex-wrap items-center justify-between gap-3 border-b border-border/60 pb-4">
          <div className="flex items-center gap-3">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-xl border border-primary/25 bg-gradient-to-br from-cyan-500/15 to-emerald-500/15 text-primary">
              <Volume2 className="size-5" />
            </span>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <CardTitle className="text-base sm:text-lg">
                  {activeSample.title}
                </CardTitle>
                <Badge
                  variant="secondary"
                  className="border border-primary/20 bg-primary/10 text-primary"
                >
                  {activeSample.modelLabel}
                </Badge>
              </div>
              <CardDescription className="mt-0.5 text-xs sm:text-sm">
                {activeSample.language} · {activeSample.persona} · 24 kHz WAV
              </CardDescription>
            </div>
          </div>

          <Button
            size="sm"
            className="voiceone-gradient-cta border-0 font-semibold"
            render={<Link href="/register" />}
          >
            <Sparkles className="size-3.5" />
            Generate Your Own
            <ArrowRight className="size-3.5" />
          </Button>
        </CardHeader>

        <CardContent className="space-y-5 pt-5">
          <blockquote className="rounded-xl border border-border/70 bg-background/60 px-4 py-3.5 text-sm leading-relaxed text-foreground sm:px-5 sm:text-base">
            &ldquo;{activeSample.script}&rdquo;
          </blockquote>

          <WaveformPlayer
            src={activeSample.src}
            filename={activeSample.filename}
            title={`${activeSample.language} · ${activeSample.title}`}
            subtitle={`${activeSample.modelLabel} · ${activeSample.persona} · 24,000 Hz WAV`}
            autoPlayTrigger={playTrigger}
          />
        </CardContent>
      </Card>

      {/* Multi-Language Sample Selector Cards */}
      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {visibleSamples.map((sample) => {
          const isSelected = sample.id === activeSample.id;
          return (
            <Card
              key={sample.id}
              className={cn(
                'flex flex-col justify-between border-border/80 bg-card/90 transition-all duration-200 hover:border-primary/40 hover:shadow-md',
                isSelected &&
                  'border-primary/60 bg-primary/8 shadow-md ring-1 ring-primary/25',
              )}
            >
              <CardHeader className="pb-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Badge
                      variant={isSelected ? 'default' : 'outline'}
                      className={cn(
                        'font-mono text-[10px]',
                        isSelected && 'voiceone-gradient-cta border-0 font-semibold',
                      )}
                    >
                      <Globe2 className="size-3" />
                      {sample.languageCode}
                    </Badge>
                    <Badge variant="secondary" className="text-[11px]">
                      {sample.category}
                    </Badge>
                  </div>
                  <Badge
                    variant="outline"
                    className="border-primary/25 text-[10px] text-primary"
                  >
                    {sample.modelLabel}
                  </Badge>
                </div>

                <CardTitle className="mt-2.5 text-base">{sample.language}</CardTitle>
                <CardDescription className="text-xs">
                  {sample.persona}
                </CardDescription>
              </CardHeader>

              <CardContent className="flex flex-1 flex-col justify-between gap-4 pt-0">
                <p className="line-clamp-3 text-xs leading-relaxed text-muted-foreground">
                  &ldquo;{sample.script}&rdquo;
                </p>

                <Button
                  type="button"
                  size="sm"
                  variant={isSelected ? 'default' : 'outline'}
                  className={cn(
                    'w-full justify-between',
                    isSelected && 'voiceone-gradient-cta border-0 font-semibold',
                  )}
                  onClick={() => handleSelectAndPlay(sample)}
                >
                  <span className="inline-flex items-center gap-2">
                    <Play className="size-3.5 fill-current" />
                    {isSelected ? 'Replay Sample' : `Listen in ${sample.language}`}
                  </span>
                  <span className="font-mono text-[10px] opacity-80">
                    24 kHz WAV
                  </span>
                </Button>
              </CardContent>
            </Card>
          );
        })}
      </div>
    </section>
  );
}
