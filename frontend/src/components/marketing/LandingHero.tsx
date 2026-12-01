'use client';

import * as React from 'react';
import Link from 'next/link';
import { ArrowRight, AudioWaveform, Cpu, Globe2, Pause, Play } from 'lucide-react';
import type { Language, TtsHealth } from '@/lib/api/api.types';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';

export function LandingHero({
  health,
  languages,
  voicesCount,
}: {
  health?: TtsHealth;
  languages: Language[];
  voicesCount: number;
}) {
  const videoRef = React.useRef<HTMLVideoElement>(null);
  const [videoPaused, setVideoPaused] = React.useState(false);

  const toggleBackgroundVideo = () => {
    const el = videoRef.current;
    if (!el) return;
    if (el.paused) {
      el.play().catch(() => {});
      setVideoPaused(false);
    } else {
      el.pause();
      setVideoPaused(true);
    }
  };

  return (
    <section className="relative flex min-h-[calc(100dvh-4rem)] w-full items-center overflow-hidden border-b border-border/60 bg-[#020814] text-white">
      {/* Fullscreen responsive Voiceone ambient background video */}
      <video
        ref={videoRef}
        autoPlay
        loop
        muted
        playsInline
        poster="/voiceone-logo.jpg"
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 h-full w-full min-h-full min-w-full object-cover object-center opacity-65"
      >
        <source src="/voiceone-intro.mp4" type="video/mp4" />
      </video>

      {/* Readability overlay scrim */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-br from-[#020814]/82 via-[#031224]/58 to-[#020814]/84"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-background/85 to-transparent"
      />

      <div className="relative z-10 mx-auto flex w-full max-w-4xl flex-col items-center px-4 py-16 text-center sm:px-6 lg:px-8 lg:py-24">
        <div className="flex flex-wrap items-center justify-center gap-2">
          <Badge
            variant="secondary"
            className="border border-cyan-400/30 bg-cyan-500/15 text-cyan-200"
          >
            <Cpu className="size-3" />
            Voiceone · AI Voice Studio
          </Badge>
          <Button
            type="button"
            variant="ghost"
            size="xs"
            onClick={toggleBackgroundVideo}
            className="text-zinc-300 hover:bg-white/10 hover:text-white"
            aria-label={
              videoPaused ? 'Play background video' : 'Pause background video'
            }
          >
            {videoPaused ? (
              <>
                <Play className="size-3" />
                Play Video
              </>
            ) : (
              <>
                <Pause className="size-3" />
                Pause Video
              </>
            )}
          </Button>
        </div>

        <h1 className="mt-6 font-display text-4xl font-bold tracking-tight text-white sm:text-6xl lg:text-7xl">
          Give your words a{' '}
          <span className="bg-gradient-to-r from-cyan-400 to-emerald-400 bg-clip-text text-transparent">
            Voiceone
          </span>{' '}
          sound.
        </h1>

        <p className="mt-6 max-w-2xl text-base leading-relaxed text-zinc-200 sm:text-lg">
          Generate lifelike narration, design custom vocal identities, clone permitted voices, and ship speech APIs — powered by Voiceone 2.3 and Voiceone Flash in 24 kHz WAV clarity.
        </p>

        <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
          <Button
            size="lg"
            className="voiceone-gradient-cta border-0 font-semibold"
            render={<Link href="/register" />}
          >
            Start Free Studio
            <ArrowRight className="size-4" />
          </Button>
          <Button
            variant="outline"
            size="lg"
            className="border-white/25 bg-white/10 text-white backdrop-blur-sm hover:bg-white/20 hover:text-white"
            render={<a href="#samples" />}
          >
            <AudioWaveform className="size-4 text-cyan-300" />
            Listen to Samples
          </Button>
          <Button
            variant="ghost"
            size="lg"
            className="text-zinc-200 hover:bg-white/10 hover:text-white"
            render={<Link href="/pricing" />}
          >
            Pricing &amp; Estimator
          </Button>
        </div>

        <div className="mt-10 flex flex-wrap items-center justify-center gap-6 text-xs text-zinc-200 sm:text-sm">
          <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-black/30 px-3.5 py-1.5 backdrop-blur-md">
            <AudioWaveform className="size-4 text-cyan-400" />
            {voicesCount || 54} Preset Voices
          </span>
          <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-black/30 px-3.5 py-1.5 backdrop-blur-md">
            <Globe2 className="size-4 text-emerald-400" />
            {languages.length || 12}+ Languages
          </span>
          <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-black/30 px-3.5 py-1.5 backdrop-blur-md">
            <Cpu className="size-4 text-cyan-400" />
            {health?.ready ? `Live (${health.device.toUpperCase()})` : '24 kHz WAV'}
          </span>
        </div>
      </div>
    </section>
  );
}
