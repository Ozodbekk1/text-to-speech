'use client';

import * as React from 'react';
import Link from 'next/link';
import { ArrowRight, AudioWaveform, Pause, Play, Sparkles } from 'lucide-react';
import type { Language, TtsHealth } from '@/lib/api/api.types';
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
      {/* Ambient Voiceone background video */}
      <video
        ref={videoRef}
        autoPlay
        loop
        muted
        playsInline
        poster="/voiceone-logo.jpg"
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 h-full w-full object-cover object-center opacity-55"
      >
        <source src="/voiceone-intro.mp4" type="video/mp4" />
      </video>

      {/* Layered cinematic scrims for crisp contrast */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(65%_55%_at_50%_38%,rgba(6,182,212,0.16),rgba(2,8,20,0.72)_62%,rgba(2,8,20,0.94)_100%)]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 h-36 bg-gradient-to-t from-background via-background/60 to-transparent"
      />

      {/* Discreet corner video toggle */}
      <button
        type="button"
        onClick={toggleBackgroundVideo}
        aria-label={
          videoPaused ? 'Play background video' : 'Pause background video'
        }
        className="absolute bottom-5 right-5 z-20 inline-flex size-9 items-center justify-center rounded-full border border-white/15 bg-black/40 text-white/75 backdrop-blur-md transition-colors hover:border-white/30 hover:bg-black/60 hover:text-white"
      >
        {videoPaused ? (
          <Play className="size-3.5 fill-current" />
        ) : (
          <Pause className="size-3.5" />
        )}
      </button>

      <div className="relative z-10 mx-auto flex w-full max-w-5xl flex-col items-center px-4 py-20 text-center sm:px-6 lg:px-8 lg:py-28">
        {/* Eyebrow pill */}
        <div className="inline-flex items-center gap-2 rounded-full border border-cyan-400/30 bg-cyan-500/10 px-4 py-1.5 text-xs font-medium text-cyan-200 backdrop-blur-md">
          <Sparkles className="size-3.5 text-cyan-300" />
          <span>Auto-Emotion Speech · Sound FX · Voice Cloning</span>
        </div>

        {/* Hero Headline */}
        <h1 className="mt-7 max-w-4xl font-display text-4xl font-bold leading-[1.04] tracking-[-0.035em] text-white sm:text-6xl lg:text-[4.65rem]">
          Studio-grade AI voices that{' '}
          <span className="bg-gradient-to-r from-cyan-300 via-teal-300 to-emerald-300 bg-clip-text text-transparent">
            feel truly human
          </span>
        </h1>

        <p className="mt-6 max-w-2xl text-base leading-relaxed text-zinc-300 sm:text-lg">
          Turn any script into expressive, auto-emotion speech, design custom vocal identities, or craft cinematic soundscapes — all in uncompressed 24 kHz studio clarity.
        </p>

        {/* Focused 2-CTA hierarchy */}
        <div className="mt-9 flex flex-wrap items-center justify-center gap-3.5">
          <Button
            size="lg"
            className="voiceone-gradient-cta h-12 rounded-xl border-0 px-7 text-sm font-semibold shadow-xl"
            render={<Link href="/register" />}
          >
            Start Creating Free
            <ArrowRight className="size-4" />
          </Button>
          <Button
            variant="outline"
            size="lg"
            className="h-12 rounded-xl border-white/20 bg-white/8 px-7 text-sm font-medium text-white backdrop-blur-md hover:border-white/35 hover:bg-white/15 hover:text-white"
            render={<a href="#samples" />}
          >
            <AudioWaveform className="size-4 text-cyan-300" />
            Hear Live Samples
          </Button>
        </div>

        {/* Refined architectural stats bar */}
        <div className="mt-14 grid w-full max-w-2xl grid-cols-3 divide-x divide-white/12 rounded-2xl border border-white/12 bg-black/35 px-2 py-4 backdrop-blur-md">
          <div className="px-3">
            <p className="font-display text-xl font-bold text-white sm:text-2xl">
              {voicesCount || 54}+
            </p>
            <p className="mt-0.5 text-[11px] text-zinc-400 sm:text-xs">
              Studio Voices
            </p>
          </div>
          <div className="px-3">
            <p className="font-display text-xl font-bold text-white sm:text-2xl">
              {languages.length || 12}+
            </p>
            <p className="mt-0.5 text-[11px] text-zinc-400 sm:text-xs">
              Global Languages
            </p>
          </div>
          <div className="px-3">
            <p className="font-display text-xl font-bold text-white sm:text-2xl">
              {health?.ready ? '24 kHz' : '24 kHz'}
            </p>
            <p className="mt-0.5 text-[11px] text-zinc-400 sm:text-xs">
              Uncompressed WAV
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
