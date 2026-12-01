'use client';

import * as React from 'react';
import { usePlans } from '@/hooks/use-billing';
import {
  useTtsHealth,
  useTtsLanguages,
  useTtsVoices,
} from '@/hooks/use-tts-catalog';
import { LandingHero } from '@/components/marketing/LandingHero';
import { LandingSamples } from '@/components/marketing/LandingSamples';
import { LandingShowcase } from '@/components/marketing/LandingShowcase';
import { LandingFaq } from '@/components/marketing/LandingFaq';

export default function LandingPage() {
  const { data: health } = useTtsHealth(30_000);
  const { data: languages = [] } = useTtsLanguages();
  const { data: voices = [] } = useTtsVoices();
  const { data: plans = [] } = usePlans();

  const displayLanguages = languages.filter((l) => l.code !== 'auto');

  return (
    <div className="bg-background">
      <LandingHero
        health={health}
        languages={displayLanguages}
        voicesCount={voices.length}
      />
      <LandingSamples />
      <LandingShowcase plans={plans} />
      <LandingFaq />
    </div>
  );
}
