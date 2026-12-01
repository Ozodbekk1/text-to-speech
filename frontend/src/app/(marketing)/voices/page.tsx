'use client';

import * as React from 'react';
import Link from 'next/link';
import { ArrowRight, Volume2 } from 'lucide-react';
import {
  getVoicePreviewTrackId,
  useVoiceLibrary,
} from '@/hooks/use-voice-library';
import { VoiceFilterBar } from '@/components/voice-library/VoiceFilterBar';
import { VoiceCard } from '@/components/voice-library/VoiceCard';
import { EmptyCard, ErrorBanner } from '@/components/common/FeedbackBlocks';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';

export default function PublicVoicesPage() {
  const lib = useVoiceLibrary();

  return (
    <div className="mx-auto max-w-7xl space-y-8 px-4 py-16 sm:px-6 lg:px-8">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <Badge variant="outline" className="border-primary/30 text-primary">
            Voice Catalog
          </Badge>
          <h1 className="mt-3 font-display text-4xl font-bold tracking-tight">
            Preset Neural Voices
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
            Browse and preview all {lib.voices.length || 54} Voiceone Flash preset voices instantly by language, accent, and gender. Sign in to generate full scripts and design custom Voiceone 2.3 identities.
          </p>
        </div>
        <Button
          className="voiceone-gradient-cta border-0 font-semibold"
          render={<Link href="/voice-library" />}
        >
          Open Interactive Library
          <ArrowRight className="size-4" />
        </Button>
      </div>

      <VoiceFilterBar
        search={lib.search}
        onSearchChange={lib.setSearch}
        gender={lib.gender}
        onGenderChange={lib.setGender}
        language={lib.language}
        onLanguageChange={lib.setLanguage}
        uniqueLanguages={lib.uniqueLanguages}
        totalCount={lib.voices.length}
        shownCount={lib.filtered.length}
      />

      {lib.error && (
        <ErrorBanner
          message={(lib.error as Error).message}
          onRetry={() => lib.refetch()}
        />
      )}

      {lib.isLoading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-44 rounded-xl" />
          ))}
        </div>
      ) : lib.filtered.length === 0 ? (
        <EmptyCard
          icon={Volume2}
          title="No matching voices"
          description="Try broadening your search or filters."
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {lib.filtered.map((voice) => {
            const isActivePlaying =
              lib.activeTrackId === getVoicePreviewTrackId(voice.id) &&
              lib.isPlaying;
            return (
              <VoiceCard
                key={voice.id}
                voice={voice}
                isActivePlaying={isActivePlaying}
                onPreview={lib.previewVoice}
              />
            );
          })}
        </div>
      )}
    </div>
  );
}
