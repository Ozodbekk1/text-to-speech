'use client';

import * as React from 'react';
import { ArrowRight } from 'lucide-react';
import { useSplashVideo } from '@/hooks/use-splash-video';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

export function SplashLoader() {
  const { phase, dismiss } = useSplashVideo(4500, 420);

  if (phase === 'gone') return null;

  return (
    <div
      role="status"
      aria-label="Loading Voiceone"
      className={cn(
        'fixed inset-0 z-[100] flex items-center justify-center overflow-hidden bg-[#020814] transition-all duration-400 ease-out',
        phase === 'leaving'
          ? 'pointer-events-none scale-[1.03] opacity-0'
          : 'scale-100 opacity-100',
      )}
    >
      <video
        autoPlay
        muted
        playsInline
        preload="auto"
        poster="/voiceone-logo.jpg"
        onEnded={dismiss}
        onError={dismiss}
        className="size-full object-cover"
      >
        <source src="/voiceone-intro.mp4" type="video/mp4" />
      </video>

      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#020814]/80 via-transparent to-[#020814]/40"
      />

      <div className="absolute right-6 bottom-6 z-10 flex items-center gap-3">
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={dismiss}
          className="border-white/25 bg-black/50 text-white backdrop-blur-md hover:bg-white/15 hover:text-white"
        >
          Skip Intro
          <ArrowRight className="size-3.5" />
        </Button>
      </div>
    </div>
  );
}
